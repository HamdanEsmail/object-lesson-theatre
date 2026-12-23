import { describe, expect, it } from 'vitest';
import type { Beat, ReadyScene } from '../../shared/types';
import { lineSeconds } from '../../shared/script';
import { BIG_SECONDS, YAWN_SECONDS, timeBeats } from './timing';

const line = (who: string, text = 'One two three four five.'): Beat => ({ k: 'line', who, mood: 'calm', text, facts: [] });
const move = (verb: string, big = false): Beat => ({ k: 'move', verb, args: [], big });
const scene = (beats: Beat[], clips: ReadyScene['clips'] = []): ReadyScene => ({ n: 3, piece: 'meet', opts: {}, beats, clips, drawn: [], pins: [] });
const gaps = { head: 0.5, tail: 1 };

describe('timeBeats', () => {
  it('uses the clip for the length of a line and the number of words without one', () => {
    const { beats, length } = timeBeats(scene([line('a'), line('b')], [{ beat: 0, url: '', seconds: 4 }]), gaps);
    expect(beats[0]!.a).toBe(0.5);
    expect(beats[0]!.b).toBeCloseTo(4.5);
    expect(beats[1]!.b - beats[1]!.a).toBeCloseTo(lineSeconds('One two three four five.'));
    expect(length).toBeCloseTo(beats[1]!.b + 1);
  });
  it('starts a move when three quarters of the line before it are spoken', () => {
    const [a, b] = timeBeats(scene([line('a'), move('jump')], [{ beat: 0, url: '', seconds: 4 }]), gaps).beats;
    expect(b!.a).toBeCloseTo(a!.a + 3);
  });
  it('lets a line end inside of a model before the picture moves on, and talks again before the move is over', () => {
    const inside: ReadyScene = { ...scene([line('a'), move('snap'), line('b')], [{ beat: 0, url: '', seconds: 4 }]), piece: 'inside' };
    const [a, m, b] = timeBeats(inside, gaps).beats;
    expect(m!.a).toBeCloseTo(a!.b);
    expect(b!.a).toBeGreaterThan(m!.a + (m!.b - m!.a) / 2);
    expect(b!.a).toBeLessThan(m!.b);
  });
  it('starts the next line when the move is four fifths done, never over the line before', () => {
    const [, m, c] = timeBeats(scene([line('a'), move('enter'), line('b')], [{ beat: 0, url: '', seconds: 1 }]), gaps).beats;
    expect(c!.a).toBeGreaterThanOrEqual(m!.a + (m!.b - m!.a) * 0.8 - 1e-9);
    const [x, , z] = timeBeats(scene([line('a'), move('jump'), line('b')], [{ beat: 0, url: '', seconds: 8 }]), gaps).beats;
    expect(z!.a).toBeGreaterThanOrEqual(x!.b);
  });
  it('gives the big moment silence before and after and two and a half seconds', () => {
    const [a, m, c] = timeBeats(scene([line('a'), move('squeeze', true), line('b')]), gaps).beats;
    expect(m!.a - a!.b).toBeGreaterThanOrEqual(0.6);
    expect(m!.b - m!.a).toBe(BIG_SECONDS);
    expect(c!.a - m!.b).toBeGreaterThanOrEqual(0.3);
  });
  it('waits for the end of a yawn, however short the word is, and lets an apple fall open slowly', () => {
    const yawn = { ...line('a', 'Yaaawn!'), gesture: 'yawn' } as Beat;
    const [y, next] = timeBeats(scene([yawn, line('b')]), gaps).beats;
    expect(next!.a - y!.a).toBeGreaterThanOrEqual(YAWN_SECONDS);
    const [open, shrink] = [['apple', 'open', 'cream'], ['apple', 'shrink']].map((args) => timeBeats(scene([{ k: 'move', verb: 'fx', args, big: false }]), gaps).beats[0]!);
    expect(open!.b - open!.a).toBeGreaterThan(shrink!.b - shrink!.a);
  });
  it('plays a scene without a word', () => {
    expect(timeBeats(scene([]), gaps).length).toBeCloseTo(1.5);
  });
});
