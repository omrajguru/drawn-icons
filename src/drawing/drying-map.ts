import { GRID_BLEED, GRID_EXTENT } from '../geometry/icon-grid.js';
import { hash, noise } from '../noise.js';
import type { IconDrawingOptions } from '../options.js';
import type { DrawingPlan } from './drawing-plan.js';

/** A coarse grid over the icon. Each cell knows when its ink dries and how dense the ink is. */
export interface DryingMap {
  /** Cells along each side. */
  resolution: number;
  /** Milliseconds after drying starts at which each cell begins to fade. */
  dryAt: Float32Array;
  /** Opacity of each cell from 0 to 255, which gives the ink its grain. */
  grain: Uint8Array;
  /** The latest value in dryAt. */
  duration: number;
}

export function createDryingMap(
  plan: DrawingPlan,
  { dryingSpeed, patchiness }: Pick<IconDrawingOptions, 'dryingSpeed' | 'patchiness'>,
  cellsPerUnit: number,
): DryingMap {
  const resolution = Math.round(GRID_EXTENT * cellsPerUnit);
  const cellCount = resolution * resolution;
  const dryAt = new Float32Array(cellCount).fill(-1);
  const nearest = new Float32Array(cellCount).fill(Infinity);
  const grain = new Uint8Array(cellCount);

  // Ink dries in the order it was drawn, starting at the edges of each line.
  for (const { marks, inkBefore, pace, reach } of plan.strokes) {
    const radius = Math.ceil(reach * cellsPerUnit);
    for (const mark of marks) {
      const cx = (mark.x + GRID_BLEED) * cellsPerUnit;
      const cy = (mark.y + GRID_BLEED) * cellsPerUnit;
      const time = ((inkBefore + mark.distance / pace) / dryingSpeed) * 1000;
      const maxY = Math.min(resolution - 1, cy + radius);
      const maxX = Math.min(resolution - 1, cx + radius);
      for (let y = Math.max(0, Math.floor(cy) - radius); y <= maxY; y++) {
        for (let x = Math.max(0, Math.floor(cx) - radius); x <= maxX; x++) {
          const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / cellsPerUnit;
          const cell = y * resolution + x;
          if (distance < nearest[cell]) {
            nearest[cell] = distance;
            dryAt[cell] = time + 350 * (1 - Math.min(1, distance / reach));
          }
        }
      }
    }
  }

  let first = Infinity;
  let last = 0;
  for (let cell = 0; cell < cellCount; cell++) {
    const column = cell % resolution;
    const row = Math.floor(cell / resolution);
    const x = column / cellsPerUnit;
    const y = row / cellsPerUnit;
    const pit = hash(column, row, 8) < 0.05 ? 0.16 : 0;
    grain[cell] = 255 * (0.86 + 0.14 * noise(x * 3.1, y * 3.1, 5) - pit);
    if (dryAt[cell] < 0) continue;

    const patch = noise(x / 1.5, y / 1.5, 17) * 0.6 + noise(x / 0.6, y / 0.6, 29) * 0.4;
    dryAt[cell] = Math.max(0, dryAt[cell] + (patch - 0.5) * 2 * patchiness + patchiness);
    first = Math.min(first, dryAt[cell]);
    last = Math.max(last, dryAt[cell]);
  }
  for (let cell = 0; cell < cellCount; cell++) dryAt[cell] = Math.max(0, dryAt[cell] - first);
  return { resolution, dryAt, grain, duration: Math.max(0, last - first) };
}
