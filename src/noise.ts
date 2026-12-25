export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const smoothstep = (value: number) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

/** A repeatable random number from 0 to 1 for a pair of integers. */
export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise from 0 to 1. */
export function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smoothstep(x - i);
  const v = smoothstep(y - j);
  const a = hash(i, j, seed);
  const b = hash(i + 1, j, seed);
  const c = hash(i, j + 1, seed);
  const d = hash(i + 1, j + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

/** Smooth 1D noise from -1 to 1, used along the length of a stroke. */
export const wave = (x: number, seed: number) =>
  (noise(x, 0.5, seed) * 0.7 + noise(x * 2.7, 9.5, seed) * 0.3) * 2 - 1;

/** The same text always gives the same seed, so an icon looks the same every time it is drawn. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) & 0xffff;
}
