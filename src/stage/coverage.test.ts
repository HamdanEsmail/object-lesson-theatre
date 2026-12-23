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
