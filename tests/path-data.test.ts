import { describe, expect, it } from 'vitest';
import { parsePathData } from '../src/geometry/path-data';

const lastPoint = (d: string) => parsePathData(d).at(-1)!.at(-1)!;
const expectPoint = (point: { x: number; y: number }, x: number, y: number) => {
  expect(point.x).toBeCloseTo(x, 5);
  expect(point.y).toBeCloseTo(y, 5);
};

describe('parsePathData', () => {
  it('follows relative and absolute lines', () => {
    expect(parsePathData('M1 2l3 4H10v-2')).toEqual([[{ x: 1, y: 2 }, { x: 4, y: 6 }, { x: 10, y: 6 }, { x: 10, y: 4 }]]);
  });
  it('treats extra moveto pairs as lines', () => {
    expect(parsePathData('m1 1 2 0 0 2')[0]).toEqual([{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 3 }]);
  });
  it('continues from the start of a subpath after it closes', () => {
    const [, second] = parsePathData('M2 2h4v4zl1 1');
    expect(second).toEqual([{ x: 2, y: 2 }, { x: 3, y: 3 }]);
  });
  it('reads numbers with no separators', () => {
    expectPoint(lastPoint('M.5.5l-1-1.5.25.25'), -0.25, -0.75);
  });
  it('reads packed arc flags', () => {
    expectPoint(lastPoint('M10 10a2 2 0 01-2 2'), 8, 12);
  });
  it('keeps every point of a circular arc on the circle', () => {
    for (const p of parsePathData('M12 2A10 10 0 1 1 11.99 2')[0]) expect(Math.hypot(p.x - 12, p.y - 12)).toBeCloseTo(10, 1);
  });
  it('mirrors the handle for smooth curves', () => {
    const smooth = parsePathData('M0 0C0 4 4 4 4 0S8 -4 8 0')[0];
    const explicit = parsePathData('M0 0C0 4 4 4 4 0C4 -4 8 -4 8 0')[0];
    expect(smooth).toEqual(explicit);
  });
  it('raises quadratic curves to the same shape', () => {
    const middle = parsePathData('M0 0Q4 8 8 0')[0][12];
    expectPoint(middle, 4, 4);
  });
  it('keeps what it has read when the data breaks off', () => {
    expect(parsePathData('M0 0L5 5L')).toEqual([[{ x: 0, y: 0 }, { x: 5, y: 5 }]]);
  });
});
