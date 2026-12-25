import { createDryingMap, type DryingMap } from '../drawing/drying-map.js';
import { planDrawing } from '../drawing/drawing-plan.js';
import { serializeIcon, type IconSource } from '../geometry/icon-source.js';
import { GRID_EXTENT } from '../geometry/icon-grid.js';
import { clamp, hash, smoothstep } from '../noise.js';
import { defaultIconOptions, prefersStillDrawing, resolveOptions, type IconDrawingOptions } from '../options.js';
import { animationClock } from './animation-clock.js';
import { clearLayer, createFillMask, createLayer, get2dContext, paintMark, prepareCanvas } from './canvas-surface.js';
import { observeColorChanges } from './color-observer.js';

export type DrawingPhase = 'idle' | 'drawing' | 'drawn' | 'erasing' | 'empty';

export interface IconDrawing {
  readonly phase: DrawingPhase;
  readonly strokeCount: number;
  /** Milliseconds from the first mark to the last. */
  readonly duration: number;
  /** Draws from the beginning. The delay option is used when no delay is given. */
  play(delay?: number): void;
  /** Clears the icon in patches. Resolves when the canvas is empty, or when something interrupts it. */
  erase(): Promise<void>;
  /** Turns looping on or off. When turned off, the current drawing finishes and stays. */
  setLooping(isLooping: boolean): void;
  /** Stops the animation where it is. */
  stop(): void;
  /** Paints the finished icon again, for color changes that cannot be detected. */
  repaint(): void;
  /** Stops the animation and removes listeners. */
  destroy(): void;
}

const CELL_FADE = 260;
const ERASE_SPREAD = 150;
const ERASE_FADE = 200;

export function drawIcon(canvas: HTMLCanvasElement, icon: IconSource, options?: Partial<IconDrawingOptions>): IconDrawing {
  const settings = resolveOptions(defaultIconOptions, options);
  const isStill = prefersStillDrawing(settings);
  const plan = planDrawing(serializeIcon(icon), settings);
  const { pixels, context } = prepareCanvas(canvas, settings.size);
  const ink = createLayer(canvas, pixels);
  const solid = plan.fills.length
    ? { ink: createLayer(canvas, pixels), mask: createFillMask(canvas, pixels, plan.fills) }
    : null;

  let phase: DrawingPhase = 'idle';
  let isLooping = settings.loop;
  let isDrying = false;
  let startedAt = 0;
  let eraseStartedAt = 0;
  let strokeIndex = 0;
  let markIndex = 0;
  let resolveErase: (() => void) | null = null;
  let paintedColor = '';
  let drying: { map: DryingMap; image: ImageData; layer: CanvasRenderingContext2D } | null = null;

  // Built on the first play, so icons that are never shown cost less.
  const getDrying = () => {
    if (!drying) {
      const map = createDryingMap(plan, settings, clamp(pixels / GRID_EXTENT, 5, 12));
      const cells = canvas.ownerDocument.createElement('canvas');
      cells.width = cells.height = map.resolution;
      const layer = get2dContext(cells);
      const image = layer.createImageData(map.resolution, map.resolution);
      image.data.fill(255);
      drying = { map, image, layer };
    }
    return drying;
  };

  /** Fades each cell of ink. The callback returns 0 for wet and 1 for gone. */
  const fadeCells = (progress: (dryAt: number, cell: number) => number) => {
    const { map, image, layer } = getDrying();
    for (let cell = 0; cell < map.grain.length; cell++) {
      image.data[cell * 4 + 3] = map.grain[cell] * (1 - smoothstep(progress(map.dryAt[cell], cell)));
    }
    layer.putImageData(image, 0, 0);
  };

  const readColor = () => settings.color ?? getComputedStyle(canvas).color;

  const paint = () => {
    paintedColor = readColor();
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, pixels, pixels);
    if (solid) {
      context.drawImage(solid.ink.canvas, 0, 0);
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(solid.mask, 0, 0);
      context.globalCompositeOperation = 'source-over';
    }
    context.drawImage(ink.canvas, 0, 0);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(getDrying().layer.canvas, 0, 0, pixels, pixels);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = paintedColor;
    context.fillRect(0, 0, pixels, pixels);
  };

  const clearInk = () => {
    clearLayer(ink, pixels);
    if (solid) clearLayer(solid.ink, pixels);
    strokeIndex = markIndex = 0;
    isDrying = false;
    fadeCells(() => 0);
  };

  const advanceInk = (elapsed: number) => {
    for (; strokeIndex < plan.strokes.length; strokeIndex++, markIndex = 0) {
      const { marks, isClipped, startTime, pace } = plan.strokes[strokeIndex];
      const layer = isClipped && solid ? solid.ink : ink;
      const penDistance = ((elapsed - startTime) / 1000) * settings.speed * pace;
      if (penDistance < 0) return;
      for (; markIndex < marks.length; markIndex++) {
        if (marks[markIndex].distance > penDistance) return;
        paintMark(layer, marks, markIndex);
      }
    }
  };

  const settleErase = () => {
    resolveErase?.();
    resolveErase = null;
  };

  const drawFrame = (now: number) => {
    const elapsed = now - startedAt;
    if (elapsed < 0) return;
    advanceInk(elapsed);
    if (elapsed <= plan.duration) return paint();

    // A drying icon finishes its cycle first, so turning looping off never makes ink jump back.
    if (!isLooping && !isDrying) {
      fadeCells(() => 0);
      paint();
      phase = 'drawn';
      animationClock.stop(handleFrame);
      return;
    }
    const dryingTime = elapsed - plan.duration - settings.hold;
    if (dryingTime > 0) {
      isDrying = true;
      fadeCells(dryAt => (dryingTime - dryAt) / CELL_FADE);
    }
    if (dryingTime > getDrying().map.duration + CELL_FADE + settings.rest) {
      startedAt = now;
      clearInk();
    }
    paint();
  };

  const eraseFrame = (now: number) => {
    const elapsed = now - eraseStartedAt;
    const { resolution } = getDrying().map;
    // Neighboring cells go together in blocks of four by four.
    fadeCells((_, cell) => {
      const block = hash((cell % resolution) >> 2, Math.floor(cell / resolution) >> 2, 3);
      return (elapsed - ERASE_SPREAD * block) / ERASE_FADE;
    });
    paint();
    if (elapsed > ERASE_SPREAD + ERASE_FADE) {
      animationClock.stop(handleFrame);
      phase = 'empty';
      settleErase();
    }
  };

  const handleFrame = (now: number) => {
    if (!canvas.isConnected) stop();
    else if (phase === 'erasing') eraseFrame(now);
    else drawFrame(now);
  };

  const repaint = () => {
    if (phase === 'drawn') paint();
  };
  const stopObservingColor = settings.color
    ? null
    : observeColorChanges(() => {
        if (phase === 'drawn' && readColor() !== paintedColor) paint();
      });

  const stop = () => {
    animationClock.stop(handleFrame);
    settleErase();
  };

  return {
    get phase() {
      return phase;
    },
    strokeCount: plan.strokes.length,
    duration: plan.duration,
    play(delay = settings.delay) {
      stop();
      clearInk();
      if (isStill) {
        advanceInk(Infinity);
        paint();
        phase = 'drawn';
        return;
      }
      context.clearRect(0, 0, pixels, pixels);
      phase = 'drawing';
      startedAt = performance.now() + delay;
      animationClock.start(handleFrame);
    },
    erase() {
      if (phase === 'idle' || phase === 'empty') return Promise.resolve();
      stop();
      if (isStill) {
        context.clearRect(0, 0, pixels, pixels);
        phase = 'empty';
        return Promise.resolve();
      }
      return new Promise(resolve => {
        resolveErase = resolve;
        phase = 'erasing';
        eraseStartedAt = performance.now();
        animationClock.start(handleFrame);
      });
    },
    setLooping(value) {
      isLooping = value;
      if (value && phase === 'drawn' && !isStill) {
        phase = 'drawing';
        startedAt = performance.now() - plan.duration;
        animationClock.start(handleFrame);
      }
    },
    stop,
    repaint,
    destroy() {
      stop();
      stopObservingColor?.();
    },
  };
}
