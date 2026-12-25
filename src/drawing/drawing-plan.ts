import { parseIconGeometry, type FillRegion } from '../geometry/icon-geometry.js';
import { seedFrom } from '../noise.js';
import type { IconDrawingOptions } from '../options.js';
import { brushStroke, type BrushMark } from './brush.js';
import { shadeRegions } from './shading.js';
import { orderStrokes } from './stroke-order.js';

export interface PlannedStroke {
  marks: BrushMark[];
  /** True for ink that belongs to a solid shape and must stay inside it. */
  isClipped: boolean;
  /** Milliseconds from the start of the drawing. */
  startTime: number;
  /** Pen speed relative to the speed option. Shading is quicker than drawing a line. */
  pace: number;
  /** Length of ink drawn before this stroke, adjusted for pace. Decides when it dries. */
  inkBefore: number;
  /** How far from the center of the line its ink can land, in grid units. */
  reach: number;
}

export interface DrawingPlan {
  strokes: PlannedStroke[];
  fills: FillRegion[];
  /** Milliseconds from the first mark to the last. */
  duration: number;
}

const PACE = { line: 1, 'fill-edge': 1.6, shading: 3.2 };
const SHADING_LIFT = 12;

/** Decides every stroke of a drawing and when the pen reaches it. */
export function planDrawing(markup: string, options: IconDrawingOptions): DrawingPlan {
  const { outlines, fills } = parseIconGeometry(markup);
  const seed = seedFrom(markup);
  const shadingBrush: IconDrawingOptions = { ...options, strokeWidth: 1.3, roughness: 0.14 };

  let time = 0;
  let duration = 0;
  let inkBefore = 0;
  const strokes = [...orderStrokes(outlines), ...shadeRegions(fills)].map((stroke, i): PlannedStroke => {
    const isShading = stroke.kind === 'shading';
    const brush = isShading ? shadingBrush : options;
    const marks = brushStroke(stroke, brush, seed + i * 17);
    const pace = PACE[stroke.kind];
    const length = marks[marks.length - 1].distance;
    const planned = { marks, isClipped: stroke.kind !== 'line', startTime: time, pace, inkBefore, reach: brush.strokeWidth / 2 + 0.5 };

    duration = time + (length / (options.speed * pace)) * 1000;
    time = duration + (isShading ? SHADING_LIFT : options.penLift);
    inkBefore += length / pace;
    return planned;
  });
  return { strokes, fills, duration };
}
