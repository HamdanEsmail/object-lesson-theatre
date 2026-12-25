import { readFileSync, readdirSync } from 'node:fs';
import type { ReadyScene } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { isLine, isMove } from '../../shared/script';
import { type Cut, cutsOf, scoreOf } from './short';
import { timeBeats } from './timing';

const gaps = () => ({ head: 1, tail: 3 });
interface Show { scenes: ReadyScene[]; gentle: boolean }
const shows = readdirSync('public/shows').map((id): [string, Show] => {
  const { scenes, view } = JSON.parse(readFileSync(`public/shows/${id}/show.json`, 'utf8')) as { scenes: ReadyScene[]; view: { tone: string } };
  return [id, { scenes, gentle: view.tone === 'gentle' }];
});
const spoken = (scenes: ReadyScene[], cut: Cut) => {
  const scene = scenes.find((s) => s.n === cut.n)!;
  return { scene, beats: timeBeats(scene, gaps()).beats };
};

describe('the short version', () => {
  it.each(shows)('of %s begins with the problem, ends with the answer, and takes under half a minute', (_, { scenes, gentle }) => {
    const cuts = cutsOf(scenes, gaps, gentle)!, pieces = cuts.map((c) => scenes.find((s) => s.n === c.n)!.piece);
    expect(pieces[0]).toBe('wake');
    expect(pieces.at(-1)).toBe('truth');
    expect(cuts).toHaveLength(3);
    const seconds = cuts.reduce((sum, c) => sum + c.to - c.from, 0);
    expect(seconds).toBeGreaterThan(14);
    expect(seconds).toBeLessThan(27);
  });

  it.each(shows)('of %s never cuts a sentence in two', (_, { scenes, gentle }) => {
    for (const cut of cutsOf(scenes, gaps, gentle)!) {
      const { beats } = spoken(scenes, cut), lines = beats.filter((b) => isLine(b.beat) && b.b > cut.from && b.a < cut.to);
      // Only the big moment may do without words: the whole month of the moon takes too long for more.
      if (!lines.length) expect(beats.some((b) => isMove(b.beat) && b.beat.big && b.a >= cut.from && b.b <= cut.to)).toBe(true);
      for (const l of lines) {
        // the tail of the sentence before may still be in the air, but nothing may begin that does not end
        if (l.a >= cut.from) expect(l.b).toBeLessThanOrEqual(cut.to);
      }
    }
  });

  it('shows the big moment where there is one', () => {
    for (const [, { scenes, gentle }] of shows) {
      const [, middle] = cutsOf(scenes, gaps, gentle)!, { scene, beats } = spoken(scenes, middle!), big = beats.find(({ beat }) => isMove(beat) && beat.big);
      if (!scenes.some((s) => s.beats.some((b) => isMove(b) && b.big))) continue;
      expect(scene.beats.some((b) => isMove(b) && b.big)).toBe(true);
      expect(big!.a).toBeGreaterThanOrEqual(middle!.from);
      expect(big!.b).toBeLessThanOrEqual(middle!.to);
    }
  });

  it('is not there when the play has no answer', () => {
    const [, { scenes }] = shows[0]!;
    expect(cutsOf(scenes.filter((s) => s.piece !== 'truth'), gaps, false)).toBeNull();
    expect(cutsOf(scenes.map((s) => (s.piece === 'truth' ? { ...s, skip: true } : s)), gaps, false)).toBeNull();
  });

  it('leaves nothing of the answer out when it is about an illness', () => {
    const [, { scenes, gentle }] = shows.find(([id]) => id === 'the-songs-that-stay')!, cut = cutsOf(scenes, gaps, gentle)!.at(-1)!;
    expect(gentle).toBe(true);
    const lines = spoken(scenes, cut).beats.filter((b) => isLine(b.beat));
    expect(isLine(lines.at(-1)!.beat) && lines.at(-1)!.beat).toMatchObject({ text: expect.stringContaining('doctor') });
    expect(cut.to).toBeGreaterThan(lines.at(-1)!.b);
  });
});

describe('what can be heard in it', () => {
  const [, { scenes, gentle }] = shows.find(([id]) => id === 'the-fall-guy')!, cuts = cutsOf(scenes, gaps, gentle)!;
  const cues = [{ t: 0, tune: 'morning' as const }, { t: 0.1, noise: 'pop' as const }, { t: 1.5, noise: 'pop' as const, gain: 0.6 }, { t: 60, noise: 'stamp' as const }];
  const score = scoreOf(cuts, (cut) => ({ ...spoken(scenes, cut), cues }), 2.5);

  it('is every sentence of the cuts at its place', () => {
    const says = cuts.map((c) => spoken(scenes, c).beats.filter((b) => isLine(b.beat) && b.a >= c.from && b.a < c.to).length);
    expect(score.voices).toHaveLength(says.reduce((a, b) => a + b));
    const { beats } = spoken(scenes, cuts[0]!), first = beats.find((b) => isLine(b.beat))!;
    expect(score.voices[0]!.at).toBeCloseTo(first.a - cuts[0]!.from);
    for (const [i, v] of score.voices.entries()) if (i) expect(v.at).toBeGreaterThanOrEqual(score.voices[i - 1]!.at + score.voices[i - 1]!.line!.seconds!);
  });
  it('is the music from the beginning of a cut, also when it began before, and silence at the end', () => {
    expect(score.tunes[0]).toEqual({ name: 'morning', at: 0 });
    expect(score.tunes.at(-1)!.name).toBeNull();
    expect(score.tunes.at(-1)!.at).toBeLessThan(score.seconds);
  });
  it('is no noise from outside of a cut', () => {
    expect(score.noises.filter((n) => n.name === 'stamp')).toHaveLength(0);
    expect(score.noises[0]).toEqual({ name: 'pop', at: 1.5 - cuts[0]!.from, gain: 0.6 });
  });
  it('is as long as the cuts and the card at the end', () => {
    expect(score.seconds).toBeCloseTo(cuts.reduce((sum, c) => sum + c.to - c.from, 2.5));
  });
});
