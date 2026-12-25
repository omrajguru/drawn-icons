import { describe, expect, it } from 'vitest';
import { planDrawing } from '../src/drawing/drawing-plan';
import { createDryingMap } from '../src/drawing/drying-map';
import { shadeRegions } from '../src/drawing/shading';
import { orderStrokes } from '../src/drawing/stroke-order';
import { parseIconGeometry } from '../src/geometry/icon-geometry';
import { defaultIconOptions } from '../src/options';

const svg = (body: string, paint = 'fill="none" stroke="#000"') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${paint}>${body}</svg>`;
const strokesOf = (body: string) => orderStrokes(parseIconGeometry(svg(body)).outlines);

describe('orderStrokes', () => {
  it('draws large strokes before details, and higher strokes first', () => {
    const starts = strokesOf('<path d="M4 2h1"/><path d="M4 20h16"/><path d="M4 8h16"/>').map(s => s.points[0].y);
    expect(starts).toEqual([8, 20, 2]);
  });
  it('draws open strokes left to right and top to bottom', () => {
    const [vertical, horizontal] = strokesOf('<path d="M12 20V4"/><path d="M20 12H4"/>');
    expect(vertical.points[0].y).toBe(4);
    expect(horizontal.points[0].x).toBe(4);
  });
  it('starts closed shapes at the top and runs clockwise past the start', () => {
    const [ring] = strokesOf('<path d="M12 22A10 10 0 0 0 12 2A10 10 0 0 0 12 22Z"/>');
    expect(ring.isClosed).toBe(true);
    expect(ring.points[0].y).toBeCloseTo(2, 1);
    expect(ring.points[10].x).toBeGreaterThan(12);
    expect(ring.points.at(-1)!.x).toBeGreaterThan(12);
  });
});

describe('shadeRegions', () => {
  it('stays inside the shape and leaves holes empty', () => {
    const { fills } = parseIconGeometry(svg('<path fill-rule="evenodd" d="M2 2H22V22H2ZM8 8H16V16H8Z"/>', 'fill="#000"'));
    const points = shadeRegions(fills).flatMap(stroke => stroke.points);
    expect(points.length).toBeGreaterThan(100);
    for (const { x, y } of points) {
      expect(x >= 2 && x <= 22.2 && y >= 1.8 && y <= 22).toBe(true);
      expect(x > 8.2 && x < 15.8 && y > 8.2 && y < 15.8).toBe(false);
    }
  });
});

describe('planDrawing', () => {
  const markup = svg('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>');
  it('plans the same drawing for the same icon', () => {
    expect(planDrawing(markup, defaultIconOptions)).toEqual(planDrawing(markup, defaultIconOptions));
  });
  it('runs strokes one after another, with a pause between them', () => {
    const { strokes, duration } = planDrawing(markup, defaultIconOptions);
    const circleTime = (strokes[0].marks.at(-1)!.distance / defaultIconOptions.speed) * 1000;
    expect(strokes[1].startTime).toBeCloseTo(circleTime + defaultIconOptions.penLift);
    expect(duration).toBeGreaterThan(strokes[1].startTime);
  });
  it('clips only the ink of solid shapes, so lines around them survive', () => {
    const { strokes } = planDrawing(svg('<path d="M2 2H22"/><path stroke="none" fill="#000" d="M8 8H16V16H8Z"/>'), defaultIconOptions);
    const lines = strokes.filter(stroke => !stroke.isClipped);
    expect(lines).toHaveLength(1);
    expect(lines[0].marks[0].y).toBeCloseTo(2, 0);
    expect(strokes.length).toBeGreaterThan(2);
  });
  it('draws a dot for a very short line', () => {
    const { strokes, duration } = planDrawing(svg('<path d="M12 12h.01"/>'), defaultIconOptions);
    expect(strokes[0].marks).toHaveLength(1);
    expect(duration).toBe(0);
  });
  it('dries the first stroke before the last', () => {
    const plan = planDrawing(svg('<path d="M2 3h20"/><path d="M2 21h20"/>'), defaultIconOptions);
    const { resolution, dryAt, duration } = createDryingMap(plan, { ...defaultIconOptions, patchiness: 0 }, 5);
    const at = (x: number, y: number) => dryAt[Math.floor((y + 1.5) * 5) * resolution + Math.floor((x + 1.5) * 5)];
    expect(at(3, 3)).toBeLessThan(at(20, 21));
    expect(duration).toBeGreaterThan(0);
  });
});
