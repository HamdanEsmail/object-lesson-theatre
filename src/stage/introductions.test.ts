import { describe, expect, it } from 'vitest';
import type { Beat, ReadyScene, Role } from '../../shared/types';
import { bathScript } from '../../shared/examples/bath';
import { onionScript } from '../../shared/examples/onion';
import { isLine, readScript } from '../../shared/script';
import { CARD_BEAT, delayed, introductions, momentOf, withCards } from './introductions';
import { timeBeats } from './timing';

const line = (who: string, text = 'One two three four five.'): Beat => ({ k: 'line', who, mood: 'calm', text, facts: [] });
const move = (verb: string, args: string[] = [], big = false): Beat => ({ k: 'move', verb, args, big });
const gaps = { head: 1, tail: 1 }, gapsOf = () => gaps;
const cast = ['ann', 'bob', 'cat'].map((id): Role => ({ id, body: `t${id}`, name: id, part: '', voice: 'crisp', wears: [], intro: '' }));

const scene = (n: number, piece: ReadyScene['piece'], beats: Beat[], more: Partial<ReadyScene> = {}): ReadyScene => ({ n, piece, opts: {}, beats, clips: [], drawn: [], pins: [], ...more });
const opening = [
  scene(0, 'wake', [line('ann')]), scene(1, 'title', [line('narrator')]),
  scene(2, 'stars', cast.map((r) => line('narrator', `${r.name}. An old friend.`)), { clips: cast.map((_, beat) => ({ beat, url: `card-${beat}`, seconds: 2 })) }),
];
const show = (...rest: ReadyScene[]) => new Map([...opening, ...rest].map((s): [number, ReadyScene] => [s.n, s]));
const cards = (n: number, scenes: ReadonlyMap<number, ReadyScene>) => introductions(n, scenes, cast, gapsOf)!;
const roles = (n: number, scenes: ReadonlyMap<number, ReadyScene>) => cards(n, scenes).map((c) => c.role);

describe('introductions', () => {
  it('stops after the first line that somebody says once the title is over, with the line and the voice of their card', () => {
    const talk = scene(3, 'meet', [line('bob'), line('ann'), line('bob')]), found = cards(3, show(talk)), { beats } = timeBeats(talk, gaps);
    expect(found.map((c) => [c.role, c.card, c.clip?.url])).toEqual([['bob', 1, 'card-1'], ['ann', 0, 'card-0']]);
    expect(found[0]!.at).toBeGreaterThan(beats[0]!.b);
    expect(found[0]!.at).toBeLessThan(beats[1]!.a);
    expect(found[0]!.long).toBeCloseTo(2.44);
  });
  it('introduces nobody twice, and not before the title, inside, at the vote or under the stamp', () => {
    const scenes = show(
      scene(3, 'meet', [line('ann')]), scene(4, 'inside', [line('bob')]), scene(5, 'guess', [line('bob')]), scene(6, 'truth', [line('bob')]), scene(7, 'button', [line('ann'), line('bob')]), scene(8, 'end', [line('cat')]),
    );
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => roles(n, scenes))).toEqual([[], [], [], ['ann'], [], [], [], ['bob'], ['cat']]);
  });
  it('introduces whoever comes through the door on the threshold', () => {
    const scenes = show(scene(3, 'entrance', [line('ann'), line('cat')], { opts: { who: 'cat' } }));
    expect(roles(3, scenes)).toEqual(['cat', 'ann']);
    expect(cards(3, scenes)[0]!.at).toBeLessThan(gaps.head);
  });
  it('keeps out of the silence of the big moment', () => {
    const scenes = show(scene(3, 'proof', [line('ann'), move('fx', ['ann', 'melt'], true), line('ann'), line('bob')]));
    const big = timeBeats(scenes.get(3)!, gaps).beats[1]!;
    for (const { at } of cards(3, scenes)) expect(at < big.a - 0.7 || at >= big.b).toBe(true);
    expect(roles(3, scenes)).toEqual(['ann', 'bob']);
  });
  it('waits until the scenes before are there, and passes over one that has failed', () => {
    const late = show(scene(4, 'quarrel', [line('ann')]));
    expect(introductions(4, late, cast, gapsOf)).toBeNull();
    late.set(3, scene(3, 'meet', [line('ann')], { skip: true }));
    expect(roles(4, late)).toEqual(['ann']);
  });
  it('introduces nobody without the scene that has the lines', () => {
    expect(roles(3, new Map([...show(scene(3, 'meet', [line('ann')])), [2, scene(2, 'stars', [], { skip: true })]]))).toEqual([]);
  });

  it.each([['bath', bathScript], ['onion', onionScript]])('%s: everybody who speaks after the title is introduced once, between two words', (_, text) => {
    const { header, scenes } = readScript(text).script;
    const all = new Map(scenes.map((s): [number, ReadyScene] => [s.n, { ...s, clips: [], drawn: [], pins: [] }]));
    const found = scenes.flatMap((s) => introductions(s.n, all, header.cast, gapsOf)!.map((c) => ({ ...c, scene: all.get(s.n)! })));
    const talks = scenes.filter((s) => !['wake', 'title', 'stars', 'inside', 'guess', 'truth'].includes(s.piece));
    const spoken = new Set(talks.flatMap((s) => s.beats.flatMap((b) => (isLine(b) && header.cast.some((r) => r.id === b.who) ? [b.who] : []))));
    expect(found.map((c) => c.role).toSorted()).toEqual([...spoken].toSorted());
    for (const c of found) for (const b of timeBeats(c.scene, gaps).beats) if (isLine(b.beat)) expect(c.at < b.a || c.at > b.b).toBe(true);
  });
});

describe('the clock of a scene with cards', () => {
  const talk = scene(3, 'meet', [line('bob'), move('jump', ['bob']), line('ann')]), found = cards(3, show(talk)), [first, second] = found, { beats } = timeBeats(talk, gaps);
  it('stands still while a card is shown and runs on where it stopped', () => {
    const at = first!.at;
    expect(momentOf(found, at - 0.1)).toMatchObject({ u: at - 0.1, freeze: null });
    expect(momentOf(found, at + 1)).toMatchObject({ u: at, freeze: first });
    expect(momentOf(found, at + first!.long + 0.1).u).toBeCloseTo(at + 0.1);
    for (const u of [0, at - 0.01, at, second!.at, second!.at + 0.4]) expect(momentOf(found, delayed(found, u)).u).toBeCloseTo(u);
  });
  it('speaks every line once, one after the other', () => {
    const film = withCards(found, beats), lines = film.filter((b) => isLine(b.beat));
    expect(lines.map((b) => b.index)).toEqual([0, CARD_BEAT + 1, 2, CARD_BEAT]);
    lines.forEach((b, i) => i && expect(b.a).toBeGreaterThan(lines[i - 1]!.b));
    for (const b of lines) expect(b.b - b.a).toBeCloseTo(b.index >= CARD_BEAT ? 2 : beats[b.index]!.b - beats[b.index]!.a);
  });
});
