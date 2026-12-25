import { GRID_SIZE, type Point } from './icon-grid.js';
import { parsePathData } from './path-data.js';
import { resamplePolyline } from './polyline.js';
import { multiply, parseTransform, transformPoint, type Matrix } from './transform.js';

export type FillRule = 'nonzero' | 'evenodd';

export interface Outline {
  points: Point[];
  /** True when the line is the edge of a solid shape, not a stroke in the original icon. */
  isFillEdge: boolean;
}

export interface FillRegion {
  subpaths: Point[][];
  rule: FillRule;
}

export interface IconGeometry {
  outlines: Outline[];
  fills: FillRegion[];
}

const SHAPES = 'path,circle,ellipse,rect,line,polyline,polygon';
const FAINTEST_OPACITY = 0.5;
const NOT_RENDERED = 'defs,clipPath,mask,symbol,pattern,marker';

function readStyle(element: Element, name: string): string | null {
  const inline = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(element.getAttribute('style') ?? '');
  return inline ? inline[1].trim() : element.getAttribute(name);
}

function readInheritedStyle(element: Element, name: string): string | null {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const value = readStyle(node, name);
    if (value && value !== 'inherit') return value;
  }
  return null;
}

/**
 * True for shapes that are hidden or faint. Duotone icons put a faint shape behind the icon,
 * which would cover it if both were drawn in the same ink.
 */
function isBackground(element: Element): boolean {
  let opacity = 1;
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (readStyle(node, 'display') === 'none') return true;
    const value = parseFloat(readStyle(node, 'opacity') ?? '');
    if (!Number.isNaN(value)) opacity *= value;
  }
  return opacity < FAINTEST_OPACITY;
}

/** Rewrites a basic shape as path data, so there is one parser for everything. */
function toPathData(element: Element): string {
  const read = (name: string) => parseFloat(element.getAttribute(name) ?? '') || 0;
  const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
    `M${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}Z`;

  switch (element.localName.toLowerCase()) {
    case 'path':
      return element.getAttribute('d') ?? '';
    case 'circle':
      return ellipse(read('cx'), read('cy'), read('r'), read('r'));
    case 'ellipse':
      return ellipse(read('cx'), read('cy'), read('rx'), read('ry'));
    case 'line':
      return `M${read('x1')} ${read('y1')}L${read('x2')} ${read('y2')}`;
    case 'polyline':
      return `M${element.getAttribute('points') ?? ''}`;
    case 'polygon':
      return `M${element.getAttribute('points') ?? ''}Z`;
    case 'rect': {
      const x = read('x'), y = read('y'), width = read('width'), height = read('height');
      const rx = Math.min(width / 2, element.hasAttribute('rx') ? read('rx') : read('ry'));
      const ry = Math.min(height / 2, element.hasAttribute('ry') ? read('ry') : read('rx'));
      if (!rx || !ry) return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
      const corner = (dx: number, dy: number) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`;
      return `M${x + rx} ${y}H${x + width - rx}${corner(rx, ry)}V${y + height - ry}${corner(-rx, ry)}H${x + rx}${corner(-rx, -ry)}V${y + ry}${corner(rx, -ry)}Z`;
    }
  }
  return '';
}

function gridMatrix(svg: Element): Matrix {
  let box = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (box.length !== 4 || box.some(Number.isNaN) || !(box[2] > 0 && box[3] > 0)) {
    box = [0, 0, parseFloat(svg.getAttribute('width') ?? '') || GRID_SIZE, parseFloat(svg.getAttribute('height') ?? '') || GRID_SIZE];
  }
  const [x, y, width, height] = box;
  const scale = GRID_SIZE / Math.max(width, height);
  return [scale, 0, 0, scale, (GRID_SIZE - width * scale) / 2 - x * scale, (GRID_SIZE - height * scale) / 2 - y * scale];
}

/**
 * Reads the shapes in an SVG as points on the 24-unit grid.
 * Only coordinates are kept, so nothing else in the markup reaches the page.
 */
export function parseIconGeometry(markup: string): IconGeometry {
  const document = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = document.documentElement;
  if (!svg || svg.localName !== 'svg' || document.querySelector('parsererror')) {
    throw new Error('This is not a readable SVG.');
  }

  const base = gridMatrix(svg);
  const geometry: IconGeometry = { outlines: [], fills: [] };

  for (const element of svg.querySelectorAll(SHAPES)) {
    if (element.closest(NOT_RENDERED) || isBackground(element)) continue;
    const stroke = readInheritedStyle(element, 'stroke');
    const isStroked = stroke !== null && stroke !== 'none' && stroke !== 'transparent';
    const fill = readInheritedStyle(element, 'fill');
    const isFilled = fill !== 'none' && fill !== 'transparent';
    if (!isStroked && !isFilled) continue;

    let matrix: Matrix = [1, 0, 0, 1, 0, 0];
    for (let node: Element | null = element; node && node !== svg; node = node.parentElement) {
      const transform = node.getAttribute('transform');
      if (transform) matrix = multiply(parseTransform(transform), matrix);
    }
    matrix = multiply(base, matrix);

    const subpaths = parsePathData(toPathData(element)).map(points =>
      resamplePolyline(points.map(point => transformPoint(matrix, point))),
    );
    for (const points of subpaths) geometry.outlines.push({ points, isFillEdge: !isStroked });
    if (isFilled) {
      geometry.fills.push({ subpaths, rule: readInheritedStyle(element, 'fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero' });
    }
  }

  if (!geometry.outlines.length) throw new Error('No shapes were found in this SVG.');
  return geometry;
}
