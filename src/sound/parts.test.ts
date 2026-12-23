import { describe, expect, it } from 'vitest';
import { BEFORE, MARK, PLACE, ROUND } from './catalogue';
import { DeskClock } from './clock';
import { COSTUMES, dress, track } from './costume';
import { together } from './duck';
import { babble, lufs, mouth } from './loudness';
import { NOISES, TUNES } from './names';
import { silenceInFront } from './noises';

const RATE = 24_000;
/** A vowel: a buzz whose pitch glides, and silence behind it. */
const vowel = (from: number, to: number, seconds = 1) => {
  let p = 0;
  return Float32Array.from({ length: RATE * (seconds + 0.2) }, (_, i) => {
    const u = i / RATE / seconds;
    if (u > 1) return 0;
    p += (2 * Math.PI * (from + (to - from) * u)) / RATE;
    return 0.2 * (Math.sin(p) + 0.7 * Math.sin(2 * p) + 0.5 * Math.sin(3 * p) + 0.3 * Math.sin(5 * p));
  });
};
const middle = (list: number[]) => list.filter(Boolean).sort((a, b) => a - b)[Math.floor(list.filter(Boolean).length / 2)]!;

describe('the catalogue', () => {
  it('knows every name of the contract', () => {
    for (const n of NOISES) expect(PLACE[n][1], n).toBeGreaterThan(0.03);
    for (const t of TUNES) expect(ROUND[t], t).toBeGreaterThan(16);
    expect(BEFORE).toBeGreaterThan(0.1);
  });
});

describe('loudness', () => {
  it('agrees with the standard: a tone of 997 Hz at -20 dB in both speakers has -20 LUFS', () => {
    const x = Float32Array.from({ length: RATE * 2 }, (_, i) => 0.1 * Math.sin((2 * Math.PI * 997 * i) / RATE));
    expect(lufs(x, RATE)).toBeCloseTo(-20, 0);
    expect(lufs(new Float32Array(RATE), RATE)).toBe(-70);
  });
  it('opens the mouth for sound and closes it for silence', () => {
    const m = mouth(vowel(150, 150), RATE);
    expect(m.length).toBe(60);
    expect(m[25]).toBeGreaterThan(0.8);
    expect(m[58]).toBe(0);
    expect(babble(3)).toHaveLength(150);
  });
});

describe('costumes', () => {
  it('there is one for every part, and no two are the same', () => {
    expect(new Set(Object.values(COSTUMES).map((c) => JSON.stringify(c))).size).toBe(Object.keys(COSTUMES).length);
  });
  it('lift the voice by so many semitones and keep its length', () => {
    const x = vowel(150, 150), y = dress(x, RATE, { pitch: 5, swing: 1, head: 1 });
    expect(y.length).toBe(x.length);
    expect(12 * Math.log2(middle(track(y, RATE)) / 150)).toBeCloseTo(5, 0);
    expect(lufs(y, RATE)).toBeGreaterThan(lufs(x, RATE) - 3);
  });
  it('make the melody swing wider', () => {
    const span = (x: Float32Array) => {
      const f = track(x, RATE).filter(Boolean);
      return 12 * Math.log2(Math.max(...f) / Math.min(...f));
    };
    const x = vowel(130, 170);
    expect(span(dress(x, RATE, { pitch: 0, swing: 1.5, head: 1 }))).toBeGreaterThan(span(x) * 1.25);
  });
  it('leave silence and hisses alone', () => {
    expect(Math.max(...dress(new Float32Array(RATE), RATE, COSTUMES.squeak))).toBe(0);
  });
});

describe('small things', () => {
  it('lines that follow each other closely are one for the music', () => {
    expect(together([{ a: 5, b: 6 }, { a: 0, b: 2 }, { a: 2.4, b: 4.5 }, { a: 9, b: 10 }])).toEqual([{ a: 0, b: 6 }, { a: 9, b: 10 }]);
  });
  it('the click at the head tells how much silence the browser put in front', () => {
    const file = (at: number) => {
      const x = new Float32Array(32_000);
      x[Math.round(at * 32_000)] = 0.8;
      return { sampleRate: 32_000, getChannelData: () => x };
    };
    expect(silenceInFront(file(MARK))).toBeCloseTo(0);
    expect(silenceInFront(file(MARK + 0.035))).toBeCloseTo(0.035);
    expect(silenceInFront({ sampleRate: 32_000, getChannelData: () => new Float32Array(32_000) })).toBe(0);
  });
  it('the clock smooths the steps of the audio clock and allows for slow headphones', () => {
    let wall = 0;
    const ticker = { currentTime: 0, state: 'running', outputLatency: 0.2 }, clock = new DeskClock(() => wall);
    clock.follow(ticker);
    const steps: number[] = [];
    for (let i = 1, last = clock.now(); i < 200; i++) {
      wall = i / 60;
      ticker.currentTime = Math.floor(wall / 0.04) * 0.04; // moves only 25 times a second
      steps.push(clock.now() - last);
      last = clock.now();
    }
    expect(Math.max(...steps.slice(20))).toBeLessThan(0.025);
    expect(Math.min(...steps.slice(20))).toBeGreaterThan(0.008);
    // what is planned for a moment is heard when now() reaches it
    expect(clock.toAudio(clock.now() + 1) + 0.2 - ticker.currentTime).toBeCloseTo(1, 1);
  });
});
