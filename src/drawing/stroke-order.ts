import type { Outline } from '../geometry/icon-geometry.js';
import { POINT_SPACING, type Point } from '../geometry/icon-grid.js';
import { polylineLength } from '../geometry/polyline.js';

export type StrokeKind = 'line' | 'fill-edge' | 'shading';

export interface Stroke {
  points: Point[];
  kind: StrokeKind;
  isClosed: boolean;
}

/** Strokes shorter than this share of the longest one are details, and are drawn last. */
const DETAIL_RATIO = 0.2;
/** How far a closed shape runs past its start, in grid units. */
const CLOSING_OVERLAP = 0.9;

function orientStroke(points: Point[]): { points: Point[]; isClosed: boolean } {
  const first = points[0];
  const last = points[points.length - 1];
  const isClosed = points.length > 8 && Math.hypot(first.x - last.x, first.y - last.y) < POINT_SPACING * 2.5;

  if (!isClosed) {
    const isHorizontal = Math.abs(first.y - last.y) < 0.6;
    const isBackwards = isHorizontal ? last.x < first.x : last.y < first.y;
    return { isClosed, points: isBackwards ? [...points].reverse() : points };
  }

  // Closed shapes run clockwise from the point at the top nearest the middle.
  const ring = points.slice(0, -1);
  let area = 0;
  let top = Infinity;
  let sumX = 0;
  ring.forEach((p, i) => {
    const next = ring[(i + 1) % ring.length];
    area += p.x * next.y - next.x * p.y;
    top = Math.min(top, p.y);
    sumX += p.x;
  });
  if (area < 0) ring.reverse();

  const middle = sumX / ring.length;
  let start = 0;
  let nearest = Infinity;
  ring.forEach((p, i) => {
    const distance = Math.abs(p.x - middle);
    if (p.y < top + 0.08 && distance < nearest) {
      nearest = distance;
      start = i;
    }
  });
  const rotated = [...ring.slice(start), ...ring.slice(0, start)];
  const overlap = Math.min(ring.length, Math.ceil(CLOSING_OVERLAP / POINT_SPACING));
  return { isClosed, points: [...rotated, ...rotated.slice(0, overlap)] };
}

/**
 * Puts outlines in the order a person would draw them: large strokes before details,
 * then top to bottom, then left to right.
 */
export function orderStrokes(outlines: Outline[]): Stroke[] {
  const measured = outlines.map(({ points, isFillEdge }) => ({
    length: polylineLength(points),
    left: points.reduce((min, p) => Math.min(min, p.x), Infinity),
    top: points.reduce((min, p) => Math.min(min, p.y), Infinity),
    stroke: {
      ...(points.length > 1 ? orientStroke(points) : { points, isClosed: false }),
      kind: isFillEdge ? 'fill-edge' : 'line',
    } as Stroke,
  }));
  const longest = measured.reduce((max, s) => Math.max(max, s.length), 0);
  // Rounding to rows keeps the comparison consistent when several strokes sit close together.
  const row = (top: number) => Math.round(top / 1.5);
  const isDetail = (length: number) => Number(length < longest * DETAIL_RATIO);

  return measured
    .sort((a, b) => isDetail(a.length) - isDetail(b.length) || row(a.top) - row(b.top) || a.left - b.left)
    .map(s => s.stroke);
}
