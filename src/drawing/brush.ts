import type { Point } from '../geometry/icon-grid.js';
import { hash, noise, smoothstep, wave } from '../noise.js';
import type { BrushOptions } from '../options.js';
import type { Stroke } from './stroke-order.js';

interface Speck {
  x: number;
  y: number;
  radius: number;
}

/** One point along a brushed stroke, with the width of the ink on each side. */
export interface BrushMark {
  x: number;
  y: number;
  /** Unit vector pointing to the left of the direction of travel. */
  normalX: number;
  normalY: number;
  left: number;
  right: number;
  /** Distance from the start of the stroke, in grid units. */
  distance: number;
  speck?: Speck;
}

export function createBrushMark(center: Point, normal: Point, left: number, right: number, distance: number): BrushMark {
  return { x: center.x, y: center.y, normalX: normal.x, normalY: normal.y, left, right, distance };
}

/** Gives a stroke uneven pressure, rough edges and a few stray specks. */
export function brushStroke(stroke: Stroke, options: BrushOptions & { wobble: number }, seed: number): BrushMark[] {
  const { points, isClosed, kind } = stroke;
  const { strokeWidth, wobble, roughness } = options;
  if (points.length === 1) {
    const radius = strokeWidth * 0.62;
    return [createBrushMark(points[0], { x: 1, y: 0 }, radius, radius, 0)];
  }

  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const length = distances[distances.length - 1];
  const half = strokeWidth / 2;
  const taperLength = Math.min(1.8, length / 3) || 1;

  return points.map((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const span = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const normal = { x: -(after.y - before.y) / span, y: (after.x - before.x) / span };
    const distance = distances[i];

    const drift = wobble * wave(distance / 7, seed) * (kind === 'fill-edge' ? 0.3 : 1);
    const taper = isClosed ? 1 : 1 - 0.35 * (1 - smoothstep(Math.min(distance, length - distance) / taperLength));
    const pressure = half * (1 + 0.22 * wave(distance / 4, seed + 1)) * taper;
    const edge = (side: 1 | 2) => {
      const gap = noise(distance / 0.9, side * 7, seed + 2) > 0.8 ? half * 0.22 : 0;
      return Math.max(half * 0.3, pressure + roughness * 1.4 * wave(distance / 0.33, seed + 3 + side) - gap);
    };

    const center = { x: point.x + normal.x * drift, y: point.y + normal.y * drift };
    const mark = createBrushMark(center, normal, edge(1), edge(2), distance);
    if (kind === 'line' && hash(i, 3, seed) < 0.004) {
      const offset = (hash(i, 4, seed) < 0.5 ? 1 : -1) * (pressure + 0.15 + hash(i, 5, seed) * 0.35);
      mark.speck = {
        x: point.x + normal.x * offset,
        y: point.y + normal.y * offset,
        radius: 0.05 + hash(i, 6, seed) * 0.08,
      };
    }
    return mark;
  });
}
