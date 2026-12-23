import { expect, test } from 'vitest';
import { Sharpness } from './sharpness';

const PHONE = 390 * 844;
/** Plays for a while on a phone that needs `cost(ratio)` milliseconds for a picture. */
const play = (s: Sharpness, cost: (ratio: number) => number, pictures = 1200) => {
  const seen = [s.ratio];
  for (let i = 0; i < pictures; i++) if (s.saw(cost(s.ratio))) seen.push(s.ratio);
  return seen;
};

test('begins with what the screen can use and the phone can paint', () => {
  expect(new Sharpness(3, PHONE, 2.6e6).ratio).toBe(2);
  expect(new Sharpness(1, 1440 * 900, 5e6).ratio).toBe(1);
  expect(new Sharpness(2, 1024 * 1366, 2.6e6).ratio).toBeCloseTo(1.36, 1);
});
test('a fast phone keeps its sharp picture', () => {
  expect(play(new Sharpness(3, PHONE, 2.6e6), () => 16.7)).toEqual([2]);
});
test('a slow phone gets fewer pixels until it is smooth, and never more again', () => {
  const seen = play(new Sharpness(3, PHONE, 2.6e6), (r) => 10 * r * r);
  expect(seen.length).toBeGreaterThan(1);
  expect(seen).toEqual(seen.toSorted((a, b) => b - a));
  expect(10 * seen.at(-1)! ** 2).toBeLessThan(21);
});
test('a very slow one sees single pixels rather than a film that stumbles', () => {
  const slow = play(new Sharpness(2, PHONE, 2.6e6), (r) => 60 * r * r);
  expect(60 * slow.at(-1)! ** 2).toBeLessThan(40);
  expect(play(new Sharpness(2, PHONE, 2.6e6), (r) => 900 * r * r).at(-1)).toBe(0.55);
  expect(play(new Sharpness(2, PHONE, 2.6e6), (r) => 25 * r * r).at(-1)).toBe(1);
});
test('a phone that is held at thirty pictures a second keeps its pixels', () => {
  const s = new Sharpness(3, PHONE, 2.6e6);
  expect(play(s, () => 33.3)).toEqual([2, 1.64, 2]);
});
test('a heavier scene is no reason to believe that fewer pixels do not help', () => {
  const s = new Sharpness(3, PHONE, 2.6e6);
  play(s, () => 24, 40);
  expect(play(s, (r) => 14 * r * r).at(-1)).toBeLessThan(1.3);
});
test('a device without a graphics card finds its picture within a few seconds', () => {
  const s = new Sharpness(1, 960 * 540, 5e6), cost = (r: number) => 700 * r * r;
  let seconds = 0;
  while (s.ratio > 0.55 && seconds < 60) {
    seconds += cost(s.ratio) / 1000;
    s.saw(cost(s.ratio));
  }
  expect(seconds).toBeLessThan(10);
});
test('a pause of the page is not a slow picture', () => {
  const s = new Sharpness(2, PHONE, 2.6e6);
  for (let i = 0; i < 400; i++) s.saw(i % 7 ? 16.7 : 5000);
  expect(s.ratio).toBe(2);
});
