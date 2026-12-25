export interface BrushOptions {
  /** Line width in grid units, on a 24-unit icon. The width in the original SVG is not used. */
  strokeWidth: number;
  /** How uneven the edge of the line is, in grid units. */
  roughness: number;
}

interface CanvasOptions {
  /** Size of the icon in CSS pixels. */
  size: number;
  /** Any CSS color. By default the canvas's own CSS color is used, and theme changes are followed. */
  color: string | null;
  /** Pen speed, in grid units per second. */
  speed: number;
  /**
   * "user" follows the prefers-reduced-motion setting, "always" shows a finished drawing,
   * and "never" always animates.
   */
  reducedMotion: 'user' | 'always' | 'never';
}

export interface IconDrawingOptions extends BrushOptions, CanvasOptions {
  /** How far the line strays from the original path, in grid units. */
  wobble: number;
  /** Milliseconds between one stroke and the next. */
  penLift: number;
  /** Draw, dry and draw again until stopped. */
  loop: boolean;
  /** Milliseconds the finished icon stays before it starts to dry. Used when looping. */
  hold: number;
  /** How quickly drying follows the path of the pen, in grid units per second. Used when looping. */
  dryingSpeed: number;
  /** Milliseconds of spread between neighboring patches as they dry. Used when looping. */
  patchiness: number;
  /** Milliseconds the canvas stays empty before the next loop. */
  rest: number;
  /** Milliseconds before the first stroke. */
  delay: number;
}

export interface LoaderDrawingOptions extends BrushOptions, CanvasOptions {
  /** Radius of the circle, in grid units. */
  radius: number;
  /** Milliseconds before the line starts to dry behind the pen. */
  dryingDelay: number;
  /** Changes the shape of the scribble. */
  seed: number;
}

const sharedDefaults: BrushOptions & CanvasOptions = {
  size: 48,
  color: null,
  strokeWidth: 1.5,
  speed: 81,
  roughness: 0.09,
  reducedMotion: 'user',
};

export const defaultIconOptions: Readonly<IconDrawingOptions> = {
  ...sharedDefaults,
  wobble: 0.12,
  penLift: 70,
  loop: false,
  hold: 460,
  dryingSpeed: 91,
  patchiness: 560,
  rest: 150,
  delay: 0,
};

export const defaultLoaderOptions: Readonly<LoaderDrawingOptions> = {
  ...sharedDefaults,
  radius: 7,
  dryingDelay: 920,
  seed: 4,
};

/** Applies defaults. Options passed as undefined keep their default. */
export function resolveOptions<T extends object>(defaults: Readonly<T>, options: Partial<T> = {}): T {
  const resolved = { ...defaults } as T;
  for (const name of Object.keys(options) as (keyof T)[]) {
    const value = options[name];
    if (value !== undefined) resolved[name] = value;
  }
  return resolved;
}

export function prefersStillDrawing({ reducedMotion }: Pick<CanvasOptions, 'reducedMotion'>): boolean {
  if (reducedMotion !== 'user') return reducedMotion === 'always';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
