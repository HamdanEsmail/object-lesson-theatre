import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Score } from '../stage/api';
import { BEFORE, PLACE } from './catalogue';
import { createDesk } from './desk';
import { DUCKED } from './duck';
import { Invented, answers, invent } from './invented';

beforeEach(() => void invent());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const score: Score = {
  seconds: 20,
  voices: [{ url: '/a.mp3', at: 2, line: { part: 'rust', seconds: 3 } }, { url: '/b.mp3', at: 9, line: { seconds: 4 } }],
  noises: [{ name: 'pop', at: 0.4, gain: 0.6 }, { name: 'stamp', at: 14, gain: 1 }],
  tunes: [{ name: 'morning', at: 0 }, { name: 'finale', at: 8 }, { name: null, at: 19 }],
};
const mix = async () => {
  answers.set('/a.mp3', 3).set('/b.mp3', 4);
  const film = await createDesk().mix(score);
  return { film: film!, sources: Invented.all.at(-1)!.sources };
};

describe('the sound of a short film', () => {
  it('is as long as the film, and nobody has to tap for it', async () => {
    const { film } = await mix();
    expect(film.length / 48_000).toBeCloseTo(20, 2);
  });
  it('has every voice, noise and tune at its second', async () => {
    const { sources } = await mix(), at = (s: number) => sources.find((x) => x.started && Math.abs(x.started.at - s) < 1e-6);
    expect(sources).toHaveLength(6);
    expect(at(2)!.buffer!.length / 24_000).toBeCloseTo(3, 1);
    expect(at(9)!.buffer!.length / 24_000).toBeCloseTo(4, 1);
    // all noises lie in one file, and browsers may leave a little silence in front of it
    for (const [when, name] of [[0.4, 'pop'], [14, 'stamp']] as const) expect(Math.abs(at(when)!.started!.from - PLACE[name][0])).toBeLessThan(0.13);
    expect(at(0)).toMatchObject({ loop: true });
    expect(at(8)!.started!.from).toBeCloseTo(BEFORE);
  });
  it('is quiet where a voice is missing, and still a film', async () => {
    answers.set('/a.mp3', 'broken').set('/b.mp3', 4);
    const film = createDesk().mix(score);
    await vi.advanceTimersByTimeAsync(7000);
    expect((await film)!.length).toBe(20 * 48_000);
    expect(Invented.all.at(-1)!.sources).toHaveLength(5);
  });
  it('turns the music down while somebody speaks', async () => {
    const { sources } = await mix(), music = sources.find((s) => s.loop)!.to[0]!.to[0]!;
    expect(music.gain.goal(4)).toBe(DUCKED);
    expect(music.gain.goal(7)).toBe(1);
  });
});
