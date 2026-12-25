import type { BrushMark } from '../drawing/brush.js';
import type { FillRegion } from '../geometry/icon-geometry.js';
import { GRID_BLEED, GRID_EXTENT, GRID_SIZE } from '../geometry/icon-grid.js';
import { noise } from '../noise.js';

const MAX_PIXEL_RATIO = 3;

export function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This canvas has no 2D context. Use a canvas that is not already in use for WebGL.');
  return context;
}

function setGridTransform(context: CanvasRenderingContext2D, pixels: number) {
  const scale = pixels / GRID_EXTENT;
  context.setTransform(scale, 0, 0, scale, GRID_BLEED * scale, GRID_BLEED * scale);
}

/**
 * Sizes a canvas so the icon takes up exactly `size` pixels in the layout.
 * The canvas is slightly larger, and a negative margin hides the difference.
 */
export function prepareCanvas(canvas: HTMLCanvasElement, size: number) {
  const pixels = Math.max(1, Math.round(((size * GRID_EXTENT) / GRID_SIZE) * Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)));
  canvas.width = canvas.height = pixels;
  canvas.style.width = canvas.style.height = `${(size * GRID_EXTENT) / GRID_SIZE}px`;
  canvas.style.margin = `${(-size * GRID_BLEED) / GRID_SIZE}px`;
  return { pixels, context: get2dContext(canvas) };
}

/** An offscreen canvas that uses grid units and white ink. */
export function createLayer(canvas: HTMLCanvasElement, pixels: number): CanvasRenderingContext2D {
  const layer = canvas.ownerDocument.createElement('canvas');
  layer.width = layer.height = pixels;
  const context = get2dContext(layer);
  setGridTransform(context, pixels);
  context.fillStyle = context.strokeStyle = '#fff';
  return context;
}

export function clearLayer(context: CanvasRenderingContext2D, pixels: number) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, pixels, pixels);
  setGridTransform(context, pixels);
}

/** The shape of the solid regions, slightly rough, so shading stops at the edge of the icon. */
export function createFillMask(canvas: HTMLCanvasElement, pixels: number, fills: FillRegion[]): HTMLCanvasElement {
  const layer = createLayer(canvas, pixels);
  layer.lineWidth = 0.22;
  layer.lineJoin = 'round';
  const roughen = (x: number, y: number, seed: number) =>
    (noise(x / 0.45, y / 0.45, seed) - 0.5) * 0.3 + (noise(x / 2.2, y / 2.2, seed + 1) - 0.5) * 0.28;
  for (const { subpaths, rule } of fills) {
    layer.beginPath();
    for (const points of subpaths) {
      points.forEach((p, i) => {
        const x = p.x + roughen(p.x, p.y, 41);
        const y = p.y + roughen(p.x, p.y, 43);
        if (i) layer.lineTo(x, y);
        else layer.moveTo(x, y);
      });
    }
    layer.fill(rule);
    layer.stroke();
  }
  return layer.canvas;
}

/** Paints the ink between a mark and the ones just before it. Scale thins the line as it dries. */
export function paintMark(context: CanvasRenderingContext2D, marks: BrushMark[], index: number, scale = 1) {
  const mark = marks[index];
  const dot = (x: number, y: number, radius: number) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  dot(mark.x, mark.y, Math.min(mark.left, mark.right) * 0.97 * scale);

  if (index > 0) {
    const from = marks[Math.max(0, index - 2)];
    context.beginPath();
    context.moveTo(from.x + from.normalX * from.left * scale, from.y + from.normalY * from.left * scale);
    context.lineTo(mark.x + mark.normalX * mark.left * scale, mark.y + mark.normalY * mark.left * scale);
    context.lineTo(mark.x - mark.normalX * mark.right * scale, mark.y - mark.normalY * mark.right * scale);
    context.lineTo(from.x - from.normalX * from.right * scale, from.y - from.normalY * from.right * scale);
    context.fill();
  }
  if (mark.speck && scale === 1) dot(mark.speck.x, mark.speck.y, mark.speck.radius);
}
