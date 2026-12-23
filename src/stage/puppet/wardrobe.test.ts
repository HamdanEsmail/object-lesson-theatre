import { describe, expect, it, vi } from 'vitest';
import { measure, type Point } from '../anatomy';
import type { Garment } from './garments';

// The pictures need a canvas; here only their proportions matter.
const RATIO: Partial<Record<Garment, number>> = { pearls: 0.42, chain: 0.6, scarf: 0.88, tie: 1.9, steth: 0.9 };
vi.mock('./garments', () => ({ GARMENTS: new Proxy({}, { get: (_, garment: Garment) => () => ({ width: 100, height: 100 * (RATIO[garment] ?? 1) }) }) }));
vi.mock('../canvas', () => ({ textureOf: () => ({}) }));
const { fit } = await import('./wardrobe');

const oval = (wide: number): Point[] => Array.from({ length: 40 }, (_, i) => [Math.cos((i / 40) * Math.PI * 2) * wide * 0.5, 0.5 + Math.sin((i / 40) * Math.PI * 2) * 0.5]);
const box = (wide: number): Point[] => [[-wide / 2, 0], [wide / 2, 0], [wide / 2, 1], [-wide / 2, 1]];
const BODIES = { apple: oval(1), 'flat bread': oval(2.2), bottle: box(0.3), spoon: box(0.09), book: box(1.3) };
const FLOOR = 0.2;

describe.each(Object.entries(BODIES))('what hangs round the neck of the %s', (_, outline) => {
  const a = measure(outline);
  it.each(['pearls', 'chain', 'scarf', 'tie'] as const)('%s: keeps away from the mouth and ends above the ground', (wear) => {
    const [place] = fit([wear], a, FLOOR), half = place!.h! / 2;
    expect(place!.y + half).toBeLessThan(a.face.y - a.face.r * 0.8);
    expect(place!.y - half).toBeGreaterThan(-FLOOR);
  });
  it('and a string of pearls stays large enough to be seen', () => expect(fit(['pearls'], a, FLOOR)[0]!.w).toBeGreaterThan(a.face.r));
});
