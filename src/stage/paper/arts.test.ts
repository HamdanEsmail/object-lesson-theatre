import { describe, expect, it } from 'vitest';
import { type Art, ARTS } from '../../../shared/words';
import { artSvg } from './arts';
import { type Shape, readSvg } from './svg';

/** The box of a shape on the sheet. */
function boxOf({ box: [l, t, r, b], matrix: [a, c, d, e, x, y], width, stroke }: Shape) {
  const points = [[l, t], [r, t], [l, b], [r, b]].map(([px, py]) => [a * px! + d * py! + x, c * px! + e * py! + y] as const), half = stroke ? width / 2 : 0;
  return [Math.min(...points.map((p) => p[0])) - half, Math.min(...points.map((p) => p[1])) - half, Math.max(...points.map((p) => p[0])) + half, Math.max(...points.map((p) => p[1])) + half] as const;
}

describe('ready pictures', () => {
  it.each(Object.keys(ARTS) as Art[])('%s is drawn, fills its sheet and stays on it', (art) => {
    const { shapes } = readSvg(artSvg(art)), boxes = shapes.map(boxOf);
    expect(shapes.length).toBeGreaterThan(1);
    expect(shapes.length).toBeLessThan(80);
    const [l, t, r, b] = [Math.min(...boxes.map((x) => x[0])), Math.min(...boxes.map((x) => x[1])), Math.max(...boxes.map((x) => x[2])), Math.max(...boxes.map((x) => x[3]))];
    // turned shapes and arcs have boxes that are larger than they are, therefore a little room
    expect(Math.min(l, t), 'left or top').toBeGreaterThan(-16);
    expect(Math.max(r, b), 'right or bottom').toBeLessThan(230);
    expect(Math.max(r - l, b - t)).toBeGreaterThan(110);
  });
  it('asks for nothing that is not a shape', () => {
    for (const art of Object.keys(ARTS) as Art[]) expect(artSvg(art)).not.toMatch(/NaN|undefined|style|href|url/);
  });
});
