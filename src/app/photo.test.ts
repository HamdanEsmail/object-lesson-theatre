import { describe, expect, it } from 'vitest';
import { LONGEST, fit } from './photo';

// What needs a real browser (the eight EXIF turns, a file that is no photo) is in e2e/photo.test.mjs.
describe('fit', () => {
  it('makes the longer side 1600 and keeps the shape', () => {
    expect(fit(4032, 3024, LONGEST)).toEqual({ width: 1600, height: 1200 });
    expect(fit(3024, 4032, LONGEST)).toEqual({ width: 1200, height: 1600 });
  });
  it('never makes a photo larger', () => {
    expect(fit(800, 600, LONGEST)).toEqual({ width: 800, height: 600 });
  });
  it('leaves at least one pixel', () => {
    expect(fit(9000, 1, LONGEST)).toEqual({ width: 1600, height: 1 });
  });
});
