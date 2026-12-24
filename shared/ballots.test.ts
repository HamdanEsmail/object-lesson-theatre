import { expect, it } from 'vitest';
// @ts-expect-error a tool without types
import { ballots } from '../tools/ballots.mjs';
import kept from './ballots.json';

it('the backend knows the ballot of every recorded film as the audience reads it', () => {
  expect(kept).toEqual(ballots());
  expect(Object.values(kept).every((b) => b.choices.length === 3 && b.right >= 0)).toBe(true);
});
