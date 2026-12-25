import type { FillRegion } from '../geometry/icon-geometry.js';
import { GRID_SIZE, POINT_SPACING, type Point } from '../geometry/icon-grid.js';
import type { Stroke } from './stroke-order.js';

const LINE_GAP = 1.75;
const SHORTEST_LINE = 2.6;

interface Crossing {
  x: number;
  direction: number;
}

/** Where the diagonal x + y = offset crosses the edges of a region. */
function findCrossings(region: FillRegion, offset: number): Crossing[] {
  const crossings: Crossing[] = [];
  for (const points of region.subpaths) {
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      const before = p.x + p.y - offset;
      const after = q.x + q.y - offset;
      if (before < 0 === after < 0) continue;
      const t = before / (before - after);
      crossings.push({ x: p.x + (q.x - p.x) * t, direction: after > before ? 1 : -1 });
    }
  }
  return crossings.sort((a, b) => a.x - b.x);
}

/** Fills solid regions with diagonal strokes, alternating direction the way a hand shades. */
export function shadeRegions(regions: FillRegion[]): Stroke[] {
  const strokes: Stroke[] = [];
  let isReversed = false;

  for (let offset = 1; offset < GRID_SIZE * 2; offset += LINE_GAP) {
    const edges = regions.map(region => ({
      crossings: findCrossings(region, offset),
      rule: region.rule,
      next: 0,
      winding: 0,
    }));
    if (edges.every(edge => !edge.crossings.length)) continue;

    const lines: Point[][] = [];
    let line: Point[] = [];
    const finishLine = () => {
      if (line.length * POINT_SPACING * Math.SQRT2 > SHORTEST_LINE) lines.push(line);
      line = [];
    };
    for (let x = 0; x <= GRID_SIZE; x += POINT_SPACING) {
      let isInside = false;
      for (const edge of edges) {
        while (edge.next < edge.crossings.length && edge.crossings[edge.next].x <= x) {
          edge.winding += edge.crossings[edge.next++].direction;
        }
        if (edge.rule === 'evenodd' ? edge.next % 2 === 1 : edge.winding !== 0) isInside = true;
      }
      if (isInside) line.push({ x, y: offset - x });
      else finishLine();
    }
    finishLine();

    if (!lines.length) continue;
    if (isReversed) {
      lines.reverse();
      for (const points of lines) points.reverse();
    }
    isReversed = !isReversed;
    for (const points of lines) strokes.push({ points, kind: 'shading', isClosed: false });
  }
  return strokes;
}
