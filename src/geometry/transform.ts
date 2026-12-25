import type { Point } from './icon-grid.js';

/** An SVG matrix in the usual order: a, b, c, d, e, f. */
export type Matrix = readonly [number, number, number, number, number, number];

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export const transformPoint = (m: Matrix, p: Point): Point => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function matrixFor(name: string, v: number[]): Matrix | null {
  switch (name) {
    case 'matrix':
      return v.length === 6 ? (v as unknown as Matrix) : null;
    case 'translate':
      return [1, 0, 0, 1, v[0], v[1] ?? 0];
    case 'scale':
      return [v[0], 0, 0, v[1] ?? v[0], 0, 0];
    case 'rotate': {
      const cos = Math.cos(radians(v[0]));
      const sin = Math.sin(radians(v[0]));
      const cx = v[1] ?? 0;
      const cy = v[2] ?? 0;
      return [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
    }
    case 'skewX':
      return [1, 0, Math.tan(radians(v[0])), 1, 0, 0];
    case 'skewY':
      return [1, Math.tan(radians(v[0])), 0, 1, 0, 0];
  }
  return null;
}

/** Reads an SVG transform attribute, such as "translate(2 3) rotate(45)". */
export function parseTransform(value: string): Matrix {
  let result: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of value.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const numbers = (args.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const matrix = numbers.length ? matrixFor(name, numbers) : null;
    if (matrix) result = multiply(result, matrix);
  }
  return result;
}
