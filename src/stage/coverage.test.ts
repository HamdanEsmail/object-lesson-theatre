import { describe, expect, it } from 'vitest';
import { isLine, readScript } from '../../shared/script';
import { bathScript } from '../../shared/examples/bath';
import { onionScript } from '../../shared/examples/onion';
import { SHORTEST, cover } from './coverage';
import { timeBeats } from './timing';

describe.each([['bath', bathScript], ['onion', onionScript]])('the coverage of %s', (_, text) => {
  const { script } = readScript(text);
  const roles = script.header.cast.map((r) => r.id);
  for (const scene of script.scenes) {
    for (const tighten of [false, true]) {
      it(`cuts scene ${scene.n} (${scene.piece})${tighten ? ' ever closer' : ''} so that one can follow`, () => {
        const { beats, length } = timeBeats({ ...scene, clips: [], drawn: [], pins: [] }, { head: 0.6, tail: 0.6 });
        const cast = roles.filter((id) => scene.beats.some((b) => (isLine(b) ? b.who === id || b.to === id : b.args.includes(id))));
        const shots = cover(beats, length, { seed: scene.n, cast: cast.length ? cast : roles, tighten, subjects: ({ beat }) => (isLine(beat) ? [] : beat.args.filter((a) => roles.includes(a))) });
        expect(shots[0]!.a).toBe(0);
        expect(shots.at(-1)!.b).toBeCloseTo(length);
        shots.forEach((s, i) => {
          if (length > SHORTEST) expect(s.b - s.a).toBeGreaterThanOrEqual(SHORTEST - 1e-6);
          if (i) expect(s.a).toBeCloseTo(shots[i - 1]!.b);
          if (i > 1) expect(new Set([s.size, shots[i - 1]!.size, shots[i - 2]!.size]).size).toBeGreaterThan(1);
        });
      });
    }
  }
});

it('shows two at a time on a phone held upright, and everybody once', () => {
  const { script } = readScript(onionScript), scene = script.scenes.find((s) => s.piece === 'meet')!;
  const { beats, length } = timeBeats({ ...scene, clips: [], drawn: [], pins: [] }, { head: 0.6, tail: 0.6 });
  const shots = cover(beats, length, { seed: 3, cast: ['enzo', 'sulfina', 'mama'], narrow: true });
  for (const s of shots) expect(s.who.length).toBeLessThanOrEqual(2);
  expect(new Set(shots.flatMap((s) => s.who)).size).toBe(3);
});

it('keeps a paper in the picture while it is new', () => {
  const beats = [
    { index: 0, a: 1, b: 4, beat: { k: 'line', who: 'penny', mood: 'calm', text: 'I am safe.', facts: [] } },
    { index: 1, a: 5, b: 6, beat: { k: 'move', verb: 'show', args: ['rod'], big: false } },
    { index: 2, a: 5.3, b: 11, beat: { k: 'line', who: 'brown', mood: 'calm', text: 'Half copper, half wood. Paper around both of them.', facts: [] } },
    { index: 3, a: 11.4, b: 14, beat: { k: 'line', who: 'penny', mood: 'calm', text: 'I take the wood.', facts: [] } },
  ] as unknown as Parameters<typeof cover>[0];
  const shots = cover(beats, 15, { seed: 4, cast: ['penny', 'stella', 'brown'], subjects: ({ beat }) => (isLine(beat) ? [] : beat.args), shown: ({ beat }) => (isLine(beat) ? null : beat.args[0]!) });
  for (const s of shots.filter((x) => x.b > 5.2 && x.a < 10.9)) expect(s.who).toContain('rod');
  expect(shots.some((s) => s.who.includes('brown') && s.who.includes('rod'))).toBe(true);
  expect(shots.at(-1)!.who).not.toContain('rod');
});
