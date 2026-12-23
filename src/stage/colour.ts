import { clamp, mix } from './math';

/** Colours as [red, green, blue], 0 to 255. */
export type Rgb = [number, number, number];

export const parse = (hex: string): Rgb => {
  const n = parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [140, 90, 70];
};
export const css = (c: Rgb): string => `rgb(${c.map((v) => Math.round(clamp(v, 0, 255))).join()})`;
export const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
export const blend = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const light = (c: Rgb): number => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
/** Stronger or weaker colour: 1 leaves it, 0 is grey. */
export const vivid = (c: Rgb, k: number): Rgb => blend([light(c) * 255, light(c) * 255, light(c) * 255], c, k);
