import { POINT_SPACING, type Point } from './icon-grid.js';

export function polylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** Spaces points evenly, so the pen moves at a constant speed. Very short lines become one dot. */
export function resamplePolyline(points: Point[]): Point[] {
  const total = polylineLength(points);
  if (total < 0.4) return [points[0]];

  const count = Math.max(2, Math.ceil(total / POINT_SPACING));
  const resampled = [points[0]];
  const segmentLength = (k: number) => Math.hypot(points[k].x - points[k - 1].x, points[k].y - points[k - 1].y);

  let k = 1;
  let walked = 0;
  for (let i = 1; i < count; i++) {
    const target = (total * i) / count;
    let segment = segmentLength(k);
    while (walked + segment < target && k < points.length - 1) {
      walked += segment;
      k++;
      segment = segmentLength(k);
    }
    const t = segment ? (target - walked) / segment : 0;
    resampled.push({
      x: points[k - 1].x + (points[k].x - points[k - 1].x) * t,
      y: points[k - 1].y + (points[k].y - points[k - 1].y) * t,
    });
  }
  resampled.push(points[points.length - 1]);
  return resampled;
}
