import { describe, expect, it } from 'vitest';
import { type Rgb, light } from './colour';
import { expose, exposed, exposureFor, lampOf, paleness } from './exposure';

const EVEN: Rgb = [1, 1, 1];
const flat = (...colours: Rgb[]) => new Uint8ClampedArray(colours.flatMap((c) => [...c, 255]));
const fair = (c: Rgb, pale: 'white' | 'pale' | null = null, lamp = EVEN) => exposed(c, exposureFor(flat(c), lamp, pale));

describe('a fair exposure', () => {
  it('lifts what is dark, the darkest the most, and black stays darker than everything else', () => {
    const black: Rgb = [13, 11, 14], bottle: Rgb = [57, 47, 42], tray: Rgb = [140, 110, 90];
    expect(light(fair(black)) / light(black)).toBeGreaterThan(2);
    expect(light(fair(bottle)) / light(bottle)).toBeGreaterThan(1.4);
    expect(light(fair(black))).toBeLessThan(0.2);
    expect(light(fair(black))).toBeLessThan(light(fair(bottle)));
    expect(light(fair(bottle))).toBeLessThan(light(fair(tray)));
  });
  it('leaves what is bright enough', () => expect(fair([200, 180, 90])).toEqual([200, 180, 90]));
  it('keeps red red, and burns nothing out', () => {
    const [r, g, b] = fair([120, 12, 14]);
    expect(r).toBeGreaterThan(150);
    expect(Math.max(g, b)).toBeLessThan(r * 0.2);
  });
  it('makes a white thing in yellow light nearly white', () => {
    const [r, , b] = fair([186, 138, 89], 'white');
    expect(b / r).toBeGreaterThan(0.75);
    expect(light(fair([99, 87, 73], 'white'))).toBeGreaterThan(0.7);
  });
  it('takes out part of the lamp, not all of it', () => {
    const [r, g, b] = lampOf(flat([230, 190, 120], [90, 70, 40]));
    expect(r).toBeLessThan(1);
    expect(g).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(1);
    expect((230 * r) / (120 * b)).toBeGreaterThan(1.2);
  });
  it('keeps the texture on a dark thing', () => {
    const pixels = flat([20, 20, 20], [30, 30, 30]), soft = flat([25, 25, 25], [25, 25, 25]);
    expose(pixels, soft, exposureFor(pixels, EVEN, null));
    expect(pixels[4]! / pixels[0]!).toBeGreaterThan(1.5);
  });
});

it('reads from the words of a thing whether it is white', () => {
  const of = (name: string, look: string) => paleness({ name, look });
  expect(of('computer mouse', 'smooth white oval with a thin white cord')).toBe('white');
  expect(of('white cup', 'plain round cup')).toBe('white');
  expect(of('flat bread', 'pale, soft, rounded triangle')).toBe('pale');
  expect(of('red cup', 'round red cup, white inside')).toBeNull();
  expect(of('phone', 'black phone with white rim')).toBeNull();
  expect(of('water bottle', 'clear, white cap, red and white label')).toBeNull();
});
