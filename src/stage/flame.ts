import type { Thing } from '@shared/types';

/** The burning top of a cut-out, in shares of the picture: its lower end (y up, 0 to 1) and its middle. */
export interface Flame { base: number; x: number }

const BURNS = /\b(candles?|tealight|match|matches|lighter|flames?|burning|torch|lit|fire)\b/i;
export const mayBurn = ({ name, look }: Pick<Thing, 'name' | 'look'>): boolean => BURNS.test(`${name} ${look}`);

/**
 * Many photos show a burning candle. When it is blown out on stage, the flame in the picture has to go. So it is looked
 * for: a bright warm piece at the very top, with something much darker under it.
 *
 * @param pixels the thing alone and upright, transparent around it
 */
export function findFlame(pixels: Uint8ClampedArray, w: number, h: number): Flame | null {
  const rows: { y: number; hot: number; all: number; light: number; x: number }[] = [];
  for (let y = 0; y < h; y++) {
    const row = { y, hot: 0, all: 0, light: 0, x: 0 };
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
      if (pixels[i + 3]! < 128) continue;
      const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
      row.all++;
      row.light += light;
      if (light < 0.55 || r < 175 || r < b - 6) continue;
      row.hot++;
      row.x += x + 0.5;
    }
    if (row.all) rows.push(row);
  }
  const isHot = (i: number) => rows[i]!.hot > rows[i]!.all * 0.4;
  const from = rows.findIndex((_, i) => isHot(i));
  if (from < 0 || from > rows.length * 0.14) return null;
  let to = from;
  while (to < rows.length && (isHot(to) || (to + 1 < rows.length && isHot(to + 1)))) to++;
  const long = to / rows.length;
  if (long < 0.04 || long > 0.5) return null;
  const mean = (list: typeof rows) => list.reduce((s, r) => s + r.light, 0) / Math.max(1, list.reduce((s, r) => s + r.all, 0));
  const flame = rows.slice(from, to);
  if (mean(rows.slice(to + 1, to + 1 + Math.ceil(rows.length * 0.2))) > mean(flame) * 0.6) return null;
  const hot = flame.reduce((s, r) => s + r.hot, 0);
  return { base: 1 - (rows[to - 1]!.y + 1) / h, x: flame.reduce((s, r) => s + r.x, 0) / hot / w };
}
