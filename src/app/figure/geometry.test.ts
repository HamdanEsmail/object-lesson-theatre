import { describe, expect, it } from 'vitest';
import breakfast from '../../../public/tables/breakfast/table.json';
import { faceSpot, pathOf, points } from './geometry';

describe('faceSpot', () => {
  it('takes the middle of a square', () => {
    const spot = faceSpot(points([0, 0, 1, 0, 1, 1, 0, 1], 100, 100));
    expect(spot.x).toBeCloseTo(50, 0);
    expect(spot.y).toBeCloseTo(50, 0);
    expect(spot.r).toBeCloseTo(50, 0);
  });
  it('goes into the wide part of an L, not into its corner', () => {
    const spot = faceSpot(points([0, 0, 0.2, 0, 0.2, 0.5, 1, 0.5, 1, 1, 0, 1], 100, 100));
    expect(spot.y).toBeGreaterThan(60);
  });
  it('finds room for a face on everything on the breakfast table', () => {
    for (const thing of breakfast.things) {
      const spot = faceSpot(points(thing.outline, breakfast.width, breakfast.height));
      expect(spot.r, thing.name).toBeGreaterThan(20);
    }
  });
});

it('pathOf closes the line', () => {
  expect(pathOf([[0, 0], [1, 0], [1, 1]])).toBe('M0.0 0.0L1.0 0.0L1.0 1.0Z');
});
