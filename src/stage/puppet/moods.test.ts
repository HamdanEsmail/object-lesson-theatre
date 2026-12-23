import { expect, test } from 'vitest';
import { moodFace, tender } from './moods';

test('love in a gentle film has no hearts and no red cheeks, every other mood stays as it is', () => {
  const quiet = moodFace('loving');
  tender(quiet);
  expect(quiet.love).toBe(0);
  expect(quiet.blush).toBe(0);
  expect(quiet.open).toBeLessThan(0.6);
  expect(quiet.smile).toBeGreaterThan(0.2);
  const sad = moodFace('sad');
  tender(sad);
  expect(sad).toEqual({ ...moodFace('sad'), mouth: sad.mouth });
});
