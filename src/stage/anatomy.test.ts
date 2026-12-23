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
