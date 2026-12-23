import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Thing } from '../../shared/types';
import { depth, measure, slice, stageHeight } from './anatomy';
import { upright } from './outline';

const table = JSON.parse(readFileSync(new URL('../../public/tables/breakfast/table.json', import.meta.url), 'utf8')) as {
  width: number; height: number; things: Thing[];
};
const bodies = table.things.map((thing) => ({ thing, outline: upright(thing, table.width / table.height).points }));

describe('anatomy', () => {
  it.each(bodies)('puts the face of the $thing.name inside of its outline', ({ outline }) => {
    const { face } = measure(outline);
    expect(depth(outline, face.x, face.y)).toBeGreaterThanOrEqual(face.r * 0.77);
    expect(face.r).toBeGreaterThan(0.18);
    expect(face.y).toBeGreaterThan(0.35);
  });
  it.each(bodies)('gives the $thing.name two shoulders beside the face and legs under it', ({ outline }) => {
    const a = measure(outline);
    expect(a.shoulders[0][0]).toBeLessThan(a.face.x);
    expect(a.shoulders[1][0]).toBeGreaterThan(a.face.x);
    expect(a.crown.y).toBeGreaterThan(a.face.y + a.face.r * 0.7);
    expect(a.legs.apart).toBeGreaterThan(0.05);
  });
  it('gives a fork a face although it is thin', () => {
    const fork = [[-0.04, 0], [0.04, 0], [0.06, 1], [-0.06, 1]] as const;
    expect(measure(fork).face.r).toBeGreaterThan(0.12);
  });
  it('hangs a necklace under the face, not at one leg', () => {
    // a head on the right, and a leg far on the left
    const toy = [[-1.2, 0], [-0.8, 0], [-0.7, 0.35], [0.2, 0.35], [0.4, 0.2], [0.9, 0.2], [0.9, 1], [0.1, 1], [0, 0.6], [-1.2, 0.6]] as const, { collar, face } = measure(toy);
    expect(face.x).toBeGreaterThan(0.3);
    expect(Math.abs(collar.x - face.x)).toBeLessThan(face.r);
    expect(collar.y).toBeGreaterThan(0.18);
  });
  it('takes the slice that is nearest', () => {
    const cup = [[-1, 0], [1, 0], [1, 1], [0.5, 1], [0.5, 0.5], [-0.5, 0.5], [-0.5, 1], [-1, 1]] as const;
    expect(slice(cup, 0.8, -0.7)).toEqual([-1, -0.5]);
    expect(slice(cup, 0.2, 0)).toEqual([-1, 1]);
  });
  it('keeps the order of sizes', () => {
    const heights = bodies.map(({ thing, outline }) => [thing.name, stageHeight(thing.cm, measure(outline).width)] as const);
    const of = Object.fromEntries(heights);
    expect(of['teapot']).toBeGreaterThan(of['salt shaker']!);
    for (const [, h] of heights) expect(h).toBeGreaterThan(1.2);
  });
});

describe('strangers on the table', () => {
  /** A stick in the photo, `long` times as long as wide, lying at `angle` degrees against the horizontal, thicker at one end. */
  const stick = (long: number, angle: number, up = 0) => {
    const turn = (angle / 180) * Math.PI, cos = Math.cos(turn), sin = Math.sin(turn);
    const shape = [[-0.5, -0.5], [0.5, -0.9], [0.5, 0.9], [-0.5, 0.5]].map(([x, y]) => [x! * 0.4, (y! * 0.4) / long / 1.4] as const);
    const outline = shape.flatMap(([x, y]) => [0.5 + x * cos - y * sin, 0.5 + x * sin + y * cos]);
    return upright({ outline, box: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, up }, 1);
  };
  it.each([-90, -70, -110, -60])('stands a fork straight that lies at %i degrees', (angle) => {
    const { points } = stick(6, angle), top = points.filter((p) => p[1] > 0.5), foot = points.filter((p) => p[1] <= 0.5);
    const middle = (ps: typeof points) => ps.reduce((sum, p) => sum + p[0], 0) / ps.length;
    expect(top).toHaveLength(2);
    expect(Math.abs(middle(top) - middle(foot))).toBeLessThan(0.02);
  });
  it('lets a long thing that lies flat get up, thick end first', () => {
    const { points } = stick(6, 0), wide = (from: number) => {
      const xs = points.filter((p) => (from ? p[1] > 0.5 : p[1] <= 0.5)).map((p) => p[0]);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(wide(1)).toBeGreaterThan(wide(0));
  });
  it('leaves a plate lying as it is', () => {
    const plate = Array.from({ length: 24 }, (_, i) => [0.5 + 0.2 * Math.cos(-i * 0.26), 0.5 + 0.1 * Math.sin(-i * 0.26)]).flat();
    expect(upright({ outline: plate, box: { x: 0.3, y: 0.4, w: 0.4, h: 0.2 }, up: 0 }, 1).frame.turn).toBe(0);
  });
  it('makes a thin thing wide enough for a face, and nothing else', () => {
    expect(stick(9, -90).chunk).toBeGreaterThan(1.8);
    expect(stick(2.2, -90).chunk).toBeLessThan(1.1);
  });
  it('keeps brows on a flat thing: it knows how much room there is above the eyes', () => {
    const { face } = measure([[-1.2, 0], [1.2, 0], [1.2, 1], [-1.2, 1]]);
    expect(face.y + face.room * face.r).toBeCloseTo(1, 1);
  });
});
