import { describe, expect, it } from 'vitest';
import { findFlame, mayBurn } from './flame';

type Paint = [number, number, number] | null;
const W = 20, H = 100;
/** A picture from top to bottom: each part is so many rows high and so many pixels wide, in the middle. */
function picture(...parts: { rows: number; wide: number; paint: Paint }[]): Uint8ClampedArray {
  const p = new Uint8ClampedArray(W * H * 4);
  let y = 0;
  for (const { rows, wide, paint } of parts)
    for (const end = y + rows; y < end; y++)
      for (let x = (W - wide) / 2; paint && x < (W + wide) / 2; x++) p.set([...paint, 255], (y * W + x) * 4);
  return p;
}
const FLAME: Paint = [255, 220, 130], DARK: Paint = [70, 30, 25], WHITE: Paint = [245, 240, 228];

describe('the flame in a photo', () => {
  it('is found with its lower end and its middle', () => {
    const f = findFlame(picture({ rows: 10, wide: 0, paint: null }, { rows: 20, wide: 6, paint: FLAME }, { rows: 70, wide: 14, paint: DARK }), W, H);
    expect(f?.base).toBeCloseTo(0.7, 2);
    expect(f?.x).toBeCloseTo(0.5, 2);
  });
  it('is not a white candle without a flame, and not a dark thing', () => {
    expect(findFlame(picture({ rows: 100, wide: 14, paint: WHITE }), W, H)).toBeNull();
    expect(findFlame(picture({ rows: 100, wide: 14, paint: DARK }), W, H)).toBeNull();
  });
  it('is not a bright spot in the middle of something', () =>
    expect(findFlame(picture({ rows: 40, wide: 14, paint: DARK }, { rows: 15, wide: 14, paint: FLAME }, { rows: 45, wide: 14, paint: DARK }), W, H)).toBeNull());
  it('is looked for only on what can burn', () => {
    expect(mayBurn({ name: 'Candle', look: 'a red candle in a glass' })).toBe(true);
    expect(mayBurn({ name: 'Remote', look: 'a black remote control' })).toBe(false);
  });
});
