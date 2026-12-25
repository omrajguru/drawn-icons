/** Every icon is scaled to this grid, whatever its original viewBox. */
export const GRID_SIZE = 24;

/** Room around the grid, in grid units, for rough edges that stray outside the icon. */
export const GRID_BLEED = 1.5;

export const GRID_EXTENT = GRID_SIZE + GRID_BLEED * 2;

/** Distance between neighboring points on a stroke, in grid units. */
export const POINT_SPACING = 0.12;

export interface Point {
  x: number;
  y: number;
}
