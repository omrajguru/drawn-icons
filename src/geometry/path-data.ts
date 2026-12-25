import type { Point } from './icon-grid.js';

const ARGUMENT_COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const CURVE_SEGMENTS = 24;

/** Turns SVG path data into polylines, one for each subpath. */
export function parsePathData(d: string): Point[][] {
  const subpaths: Point[][] = [];
  let index = 0;
  let subpath: Point[] = [];
  let x = 0, y = 0;
  let startX = 0, startY = 0;
  let handleX = 0, handleY = 0;
  let command = '';
  let previous = '';

  const skipSeparators = () => {
    while (index < d.length && /[\s,]/.test(d[index])) index++;
  };
  const readNumber = () => {
    skipSeparators();
    const match = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(d.slice(index, index + 40));
    if (!match) return NaN;
    index += match[0].length;
    return Number(match[0]);
  };
  // Arc flags may be packed together, as in "a2 2 0 01-2 2".
  const readFlag = () => {
    skipSeparators();
    return d[index++] === '1';
  };
  const add = (px: number, py: number) => subpath.push({ x: px, y: py });
  const finishSubpath = () => {
    if (subpath.length > 1) subpaths.push(subpath);
    subpath = [];
  };

  const addCubic = (x1: number, y1: number, x2: number, y2: number, endX: number, endY: number) => {
    for (let k = 1; k <= CURVE_SEGMENTS; k++) {
      const t = k / CURVE_SEGMENTS;
      const u = 1 - t;
      add(
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * endX,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * endY,
      );
    }
    handleX = x2;
    handleY = y2;
    x = endX;
    y = endY;
  };

  const addArc = (radiusX: number, radiusY: number, rotation: number, large: boolean, sweep: boolean, endX: number, endY: number) => {
    let rx = Math.abs(radiusX);
    let ry = Math.abs(radiusY);
    if (!rx || !ry || (endX === x && endY === y)) {
      add(endX, endY);
      x = endX;
      y = endY;
      return;
    }
    // Endpoint to center conversion, from the SVG specification.
    const phi = (rotation * Math.PI) / 180;
    const cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x - endX) / 2, dy = (y - endY) / 2;
    const px = cos * dx + sin * dy, py = cos * dy - sin * dx;
    const overflow = (px * px) / (rx * rx) + (py * py) / (ry * ry);
    if (overflow > 1) {
      rx *= Math.sqrt(overflow);
      ry *= Math.sqrt(overflow);
    }
    const q = rx * rx * py * py + ry * ry * px * px;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - q) / q));
    const ux = (k * rx * py) / ry, uy = (-k * ry * px) / rx;
    const cx = cos * ux - sin * uy + (x + endX) / 2;
    const cy = sin * ux + cos * uy + (y + endY) / 2;
    const startAngle = Math.atan2((py - uy) / ry, (px - ux) / rx);
    let sweepAngle = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - startAngle;
    if (sweep && sweepAngle < 0) sweepAngle += 2 * Math.PI;
    if (!sweep && sweepAngle > 0) sweepAngle -= 2 * Math.PI;

    const segments = Math.max(2, Math.ceil(Math.abs(sweepAngle) * 14));
    for (let j = 1; j <= segments; j++) {
      const angle = startAngle + (sweepAngle * j) / segments;
      const ox = rx * Math.cos(angle), oy = ry * Math.sin(angle);
      add(cx + cos * ox - sin * oy, cy + sin * ox + cos * oy);
    }
    x = endX;
    y = endY;
  };

  for (;;) {
    skipSeparators();
    if (index >= d.length) break;
    if (/[a-z]/i.test(d[index])) command = d[index++];

    const type = command.toUpperCase();
    const relative = command !== type;
    const originX = relative ? x : 0;
    const originY = relative ? y : 0;
    if (!(type in ARGUMENT_COUNT)) break;

    if (type === 'Z') {
      if (subpath.length) {
        add(startX, startY);
        finishSubpath();
      }
      x = startX;
      y = startY;
      subpath = [{ x, y }];
      previous = type;
      command = '';
      continue;
    }

    if (type === 'A') {
      const rx = readNumber(), ry = readNumber(), rotation = readNumber();
      const large = readFlag(), sweep = readFlag();
      const endX = originX + readNumber(), endY = originY + readNumber();
      if (Number.isNaN(rx + ry + rotation + endX + endY)) break;
      addArc(rx, ry, rotation, large, sweep, endX, endY);
      previous = type;
      continue;
    }

    const v = Array.from({ length: ARGUMENT_COUNT[type] }, readNumber);
    if (v.some(Number.isNaN)) break;

    if (type === 'M') {
      finishSubpath();
      x = startX = originX + v[0];
      y = startY = originY + v[1];
      subpath = [{ x, y }];
      command = relative ? 'l' : 'L';
    } else if (type === 'L') {
      x = originX + v[0];
      y = originY + v[1];
      add(x, y);
    } else if (type === 'H') {
      x = originX + v[0];
      add(x, y);
    } else if (type === 'V') {
      y = originY + v[0];
      add(x, y);
    } else if (type === 'C') {
      addCubic(originX + v[0], originY + v[1], originX + v[2], originY + v[3], originX + v[4], originY + v[5]);
    } else if (type === 'S') {
      const smooth = /[CS]/.test(previous);
      addCubic(
        smooth ? 2 * x - handleX : x, smooth ? 2 * y - handleY : y,
        originX + v[0], originY + v[1], originX + v[2], originY + v[3],
      );
    } else {
      // Q and T, raised to a cubic.
      const smooth = /[QT]/.test(previous);
      const controlX = type === 'Q' ? originX + v[0] : smooth ? 2 * x - handleX : x;
      const controlY = type === 'Q' ? originY + v[1] : smooth ? 2 * y - handleY : y;
      const endX = originX + v[v.length - 2], endY = originY + v[v.length - 1];
      addCubic(
        x + (2 / 3) * (controlX - x), y + (2 / 3) * (controlY - y),
        endX + (2 / 3) * (controlX - endX), endY + (2 / 3) * (controlY - endY),
        endX, endY,
      );
      handleX = controlX;
      handleY = controlY;
    }
    previous = type;
  }
  finishSubpath();
  return subpaths;
}
