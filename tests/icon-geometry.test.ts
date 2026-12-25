import { describe, expect, it } from 'vitest';
import { parseIconGeometry } from '../src/geometry/icon-geometry';
import { serializeIcon } from '../src/geometry/icon-source';

const svg = (body: string, attributes = 'viewBox="0 0 24 24" fill="none" stroke="currentColor"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;
const bounds = (markup: string) => {
  const points = parseIconGeometry(markup).outlines.flatMap(outline => outline.points);
  const round = (n: number) => Math.round(n * 100) / 100;
  return [
    Math.min(...points.map(p => p.x)), Math.min(...points.map(p => p.y)),
    Math.max(...points.map(p => p.x)), Math.max(...points.map(p => p.y)),
  ].map(round);
};

describe('parseIconGeometry', () => {
  it('scales other viewBoxes to the grid', () => {
    expect(bounds(svg('<path d="M32 32H224V224"/>', 'viewBox="0 0 256 256" fill="none" stroke="#000"'))).toEqual([3, 3, 21, 21]);
  });
  it('centres icons that are not square', () => {
    expect(bounds(svg('<path d="M0 0H20V10"/>', 'viewBox="0 0 20 10" fill="none" stroke="#000"'))).toEqual([0, 6, 24, 18]);
  });
  it('applies nested transforms in order', () => {
    expect(bounds(svg('<g transform="translate(10 0)"><path transform="scale(2) rotate(90)" d="M0 0H3"/></g>'))).toEqual([10, 0, 10, 6]);
  });
  it('rotates around a given point', () => {
    expect(bounds(svg('<path transform="rotate(180 12 12)" d="M2 2H6"/>'))).toEqual([18, 22, 22, 22]);
  });
  it('reads basic shapes', () => {
    const body = '<circle cx="4" cy="4" r="2"/><rect x="10" y="10" width="4" height="6" rx="1"/><line x1="1" y1="20" x2="5" y2="20"/><polygon points="18,18 22,18 20,22"/>';
    expect(parseIconGeometry(svg(body)).outlines).toHaveLength(4);
    const [left, top, right, bottom] = bounds(svg(body));
    expect([left, top]).toEqual([1, 2]);
    expect(right).toBeCloseTo(22, 1);
    expect(bottom).toBeCloseTo(22, 1);
  });
  it('separates solid shapes from strokes', () => {
    const { outlines, fills } = parseIconGeometry(svg('<path fill="currentColor" d="M4 4H20V20H4Z"/><path fill="none" stroke="red" d="M2 2H6"/>', 'viewBox="0 0 24 24"'));
    expect(outlines.map(outline => outline.isFillEdge)).toEqual([true, false]);
    expect(fills).toHaveLength(1);
  });
  it('keeps both the stroke and the fill of a shape that has both', () => {
    const { outlines, fills } = parseIconGeometry(svg('<path fill="currentColor" d="M4 4H20V20Z"/>'));
    expect(outlines[0].isFillEdge).toBe(false);
    expect(fills).toHaveLength(1);
  });
  it('lets inline style win over attributes', () => {
    expect(parseIconGeometry(svg('<path style="stroke:none;fill:#000" d="M4 4H20V20Z"/>')).fills).toHaveLength(1);
  });
  it('ignores definitions, hidden shapes and empty backgrounds', () => {
    const body = '<defs><path d="M0 0H9"/></defs><path display="none" d="M0 0H9"/><path stroke="none" fill="none" d="M0 0h24v24H0z"/><path d="M5 5H8"/>';
    expect(bounds(svg(body))).toEqual([5, 5, 8, 5]);
  });
  it('leaves out the faint layer of a duotone icon', () => {
    expect(bounds(svg('<g opacity="0.2"><path d="M0 0H24V24"/></g><path opacity="0.9" d="M5 5H8"/>'))).toEqual([5, 5, 8, 5]);
  });
  it('explains what is wrong', () => {
    expect(() => parseIconGeometry('<svg><path</svg>')).toThrow('not a readable SVG');
    expect(() => parseIconGeometry('hello')).toThrow('not a readable SVG');
    expect(() => parseIconGeometry(svg(''))).toThrow('No shapes');
  });
});

describe('serializeIcon', () => {
  it('reads icon data that sets its own paint, like Hugeicons', () => {
    const markup = serializeIcon([['path', { d: 'M4 4H20V20Z', fill: 'currentColor', fillRule: 'evenodd', key: '0' }]]);
    expect(markup).toContain('fill-rule="evenodd"');
    expect(markup).not.toContain('key=');
    expect(parseIconGeometry(markup).fills[0].rule).toBe('evenodd');
  });
  it('strokes icon data that sets no paint, like Lucide', () => {
    expect(parseIconGeometry(serializeIcon([['circle', { cx: 12, cy: 12, r: 4 }]])).outlines[0].isFillEdge).toBe(false);
  });
  it('escapes attribute values', () => {
    expect(serializeIcon([['path', { d: '"><script>' }]])).toContain('&quot;>&lt;script>');
  });
});
