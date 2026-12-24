import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RIGS } from '@shared/rigs';
import { ease } from '../math';
import { Path } from './cord';
import { matterOf } from './matter';
import { type Channel, Stream } from './stream';
import { patient } from '.';
import { Track, tremble } from './track';

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const textOf = (rig: string) => (existsSync(here(`${rig}.ts`)) ? readFileSync(here(`${rig}.ts`), 'utf8') : readdirSync(here(rig)).map((f) => readFileSync(here(`${rig}/${f}`), 'utf8')).join('\n'));

describe('the paper models', () => {
  it.each(Object.entries(RIGS))('%s answers every move that a script may ask for', (id, rig) => {
    const text = textOf(id);
    expect(Object.keys(rig.verbs).filter((verb) => !new RegExp(`['"\\s{,]${verb}['":\\s,(]`).test(text))).toEqual([]);
  });
});

describe('a wait', () => {
  it('is no move for a model', () => {
    const heard: string[] = [], move = (verb: string) => ({ verb, args: [], a: 0, b: 1, big: false });
    patient((ctx) => (heard.push(...ctx.moves.map((m) => m.verb)), null as never))({ moves: ['wait', 'pull', 'wait', 'melt'].map(move) } as never);
    expect(heard).toEqual(['pull', 'melt']);
  });
});

describe('Track', () => {
  const t = new Track(1).to(2, 4, 5, ease.line).to(3, 5, 0, ease.line).there(6, 8, 3);
  it('rests before the first move and keeps what the last one did', () => {
    expect([t.at(0), t.at(2), t.at(5), t.at(5.9), t.at(9)]).toEqual([1, 1, 0, 0, 0]);
  });
  it('goes on from where it is when a move cuts into another one', () => {
    expect(t.at(3)).toBeCloseTo(3);
    expect(t.at(4)).toBeCloseTo(1.5);
  });
  it('gives the same number whatever was asked before', () => {
    const forwards = [1, 3.3, 4.4, 7].map((u) => t.at(u)), backwards = [7, 4.4, 3.3, 1].map((u) => t.at(u)).reverse();
    expect(forwards).toEqual(backwards);
  });
  it('does not tremble outside of its time', () => {
    expect([tremble(0.9, 1, 2), tremble(2.1, 1, 2)]).toEqual([0, 0]);
  });
});

describe('Path', () => {
  it('begins and ends at its points and is walked at an even pace', () => {
    const p = new Path([[0, 0], [1, 3], [6, 3]]), step = (k: number) => Math.hypot(p.x(k + 0.02) - p.x(k), p.y(k + 0.02) - p.y(k));
    expect([p.x(0), p.y(0)]).toEqual([0, 0]);
    expect(p.x(1)).toBeCloseTo(6);
    expect(step(0.1)).toBeCloseTo(step(0.8), 1);
  });
});

describe('Stream', () => {
  const channel = (o: Partial<Channel> = {}): Channel => ({
    length: 12, long: 14, size: 0.7, n: 42, lanes: 3, speed: () => 2, width: () => 1, walls: [], hole: { k: 0.6, open: () => false }, drained: () => false, loads: [], unloads: [], ...o,
  });
  const all = (s: Stream, t: number) => Array.from({ length: 42 }, (_, i) => ({ ...s.at(i, t) }));
  it('lets nobody past a plug and piles them up behind it', () => {
    const s = new Stream(channel({ walls: [{ k: 0.5, shut: (t) => t > 1 }] })), late = all(s, 11.5);
    expect(late.filter((d) => d.k > 0.5 && d.k < 1.05)).toHaveLength(0);
    expect(late.filter((d) => d.k > 0.3 && d.k <= 0.5).length).toBeGreaterThan(8);
  });
  it('lets one lane through a neck that is nearly shut, and what has passed it runs out', () => {
    const s = new Stream(channel({ walls: [{ k: 0.5, shut: (_, lane) => lane !== 1 }] })), behind = Array.from({ length: 42 }, (_, i) => ({ lane: i % 3, k: s.at(i, 11).k })).filter(({ k }) => k > 0.55 && k < 1);
    expect(new Set(behind.map(({ lane }) => lane))).toEqual(new Set([1]));
  });
  it('keeps the distance in every lane', () => {
    const s = new Stream(channel({ walls: [{ k: 0.5, shut: () => true }] })), lane = all(s, 9).filter((_, i) => i % 3 === 0).map((d) => d.k).filter((k) => k > 0 && k < 0.5).sort((a, b) => a - b);
    for (let i = 1; i < lane.length; i++) expect(lane[i]! - lane[i - 1]!).toBeGreaterThan((0.7 / 14) * 0.9);
  });
  it('runs empty', () => {
    const s = new Stream(channel({ speed: () => 4, drained: (t) => t > 1 }));
    expect(all(s, 11).filter((d) => d.k > 0 && d.k < 1)).toHaveLength(0);
  });
  it('loses some through a hole, and stays full', () => {
    const s = new Stream(channel({ hole: { k: 0.6, open: (t) => t > 2 } }));
    expect(all(s, 8).some((d) => d.out >= 0)).toBe(true);
    expect(all(s, 11).filter((d) => d.k > 0 && d.k < 0.5).length).toBeGreaterThan(6);
  });
  it('gives the same picture in any order', () => {
    const s = new Stream(channel()), one = all(s, 5.25);
    all(s, 2);
    expect(all(s, 5.25)).toEqual(one);
  });
});

describe('matterOf', () => {
  it('goes by the last word that it knows', () => {
    expect(matterOf('bread crust')).toBe(matterOf('crust'));
    expect(matterOf('ice water')).toBe(matterOf('water'));
  });
  it('has a colour for everything', () => {
    expect(matterOf('something else', 1)).not.toBe(matterOf('something else', 2));
  });
});
