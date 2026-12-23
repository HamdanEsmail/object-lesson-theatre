import { expect, test } from 'vitest';
import { paceOf } from './pace';

const every = (ms: number, n: number, from = 0) => Array.from({ length: n }, (_, i) => from + i * ms);

test('an even pace is the same in the middle and in the slowest second', () => {
  const { middle, slowest, gap } = paceOf([{ name: 'wake', at: every(20, 200) }], 'wake');
  expect(middle).toBeCloseTo(50);
  expect(slowest).toBeCloseTo(50);
  expect(gap).toBe(20);
});
test('one bad second is found, wherever it is', () => {
  const at = [...every(20, 100), ...every(100, 10, 2100), ...every(20, 100, 3100)];
  const { middle, slowest, gap } = paceOf([{ name: 'grill', at }], 'grill');
  expect(slowest).toBeLessThan(12);
  expect(middle).toBeGreaterThan(40);
  expect(gap).toBeGreaterThanOrEqual(100);
});
test('the pause between two scenes does not count, and a screen with 120 pictures counts as sixty', () => {
  const { middle, gap } = paceOf([{ name: 'a', at: every(1000 / 120, 240) }, { name: 'b', at: every(1000 / 120, 240, 9000) }], 'all');
  expect(Math.round(middle)).toBe(60);
  expect(gap).toBeLessThan(20);
});
test('nothing seen, nothing claimed', () => {
  expect(paceOf([], 'all')).toEqual({ name: 'all', middle: 0, slowest: 0, gap: 0 });
});
