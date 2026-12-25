import { createBrushMark, type BrushMark } from '../drawing/brush.js';
import { GRID_SIZE, POINT_SPACING } from '../geometry/icon-grid.js';
import { noise, smoothstep, wave } from '../noise.js';
import { defaultLoaderOptions, prefersStillDrawing, resolveOptions, type LoaderDrawingOptions } from '../options.js';
import { animationClock } from './animation-clock.js';
import { clearLayer, paintMark, prepareCanvas } from './canvas-surface.js';

export interface LoaderDrawing {
  play(): void;
  stop(): void;
}

const FADE = 420;
const FADE_SPREAD = 800;
/** Time shown by the still version, when the pen has gone round about twice. */
const STILL_TIME = 1100;

/** One pen going round and round while the older laps dry behind it. */
export function drawLoader(canvas: HTMLCanvasElement, options?: Partial<LoaderDrawingOptions>): LoaderDrawing {
  const settings = resolveOptions(defaultLoaderOptions, options);
  const { radius, seed, speed, roughness, dryingDelay } = settings;
  const isStill = prefersStillDrawing(settings);
  const { pixels, context } = prepareCanvas(canvas, settings.size);
  const visibleTime = dryingDelay + FADE + FADE_SPREAD / 2;
  const visibleMarks = Math.ceil(((visibleTime / 1000) * speed) / POINT_SPACING) + 3;

  let marks: BrushMark[] = [];
  let firstMark = 0;
  let startedAt = 0;

  const createMark = (index: number): BrushMark => {
    const distance = index * POINT_SPACING;
    const angle = -Math.PI / 2 - distance / radius;
    const reach = radius * (1 + 0.09 * wave(distance / 23, seed) + 0.05 * Math.cos(2 * angle + 3 * wave(distance / 60, seed + 1)));
    const wander = (radius * 5) / 7;
    const normal = { x: Math.cos(angle), y: Math.sin(angle) };
    const center = {
      x: GRID_SIZE / 2 + normal.x * reach + wander * wave(distance / 29, seed + 2),
      y: GRID_SIZE / 2 + normal.y * reach + wander * wave(distance / 33, seed + 3),
    };
    const pressure = (settings.strokeWidth / 2) * (1 + 0.2 * wave(distance / 4, seed + 4));
    const edge = (side: 5 | 6) => Math.max(0, pressure + roughness * wave(distance / 0.33, seed + side));
    return createBrushMark(center, normal, edge(5), edge(6), distance);
  };

  const paint = (elapsed: number) => {
    const penMark = Math.max(0, Math.floor(((elapsed / 1000) * speed) / POINT_SPACING));
    // Dried marks are dropped, so memory stays the same however long the loader runs.
    const oldest = Math.max(0, penMark - visibleMarks);
    if (oldest > firstMark + marks.length) {
      marks = [];
      firstMark = oldest;
    } else if (oldest > firstMark) {
      marks.splice(0, oldest - firstMark);
      firstMark = oldest;
    }
    while (firstMark + marks.length <= penMark) marks.push(createMark(firstMark + marks.length));

    clearLayer(context, pixels);
    context.fillStyle = settings.color ?? getComputedStyle(canvas).color;
    context.globalAlpha = 0.93;
    for (let i = 0; i < marks.length; i++) {
      const index = firstMark + i;
      const age = (((penMark - index) * POINT_SPACING) / speed) * 1000;
      const patch = (noise((index * POINT_SPACING) / 0.8, 2, 11) - 0.5) * FADE_SPREAD;
      const scale = 1 - smoothstep((age - dryingDelay + patch) / FADE);
      if (scale > 0.06) paintMark(context, marks, i, scale);
    }
  };

  const handleFrame = (now: number) => {
    if (canvas.isConnected) paint(now - startedAt);
    else animationClock.stop(handleFrame);
  };

  return {
    play() {
      if (isStill) return paint(STILL_TIME);
      marks = [];
      firstMark = 0;
      startedAt = performance.now();
      animationClock.start(handleFrame);
    },
    stop() {
      animationClock.stop(handleFrame);
    },
  };
}
