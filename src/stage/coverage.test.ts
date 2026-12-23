import { describe, expect, it } from 'vitest';
import { isLine, readScript } from '../../shared/script';
import { bathScript } from '../../shared/examples/bath';
import { onionScript } from '../../shared/examples/onion';
import { type Shot, SHORTEST, cover, inSight, musts } from './coverage';
import { timeBeats } from './timing';

/** Plays of strangers in which somebody could not be seen: many speakers, short lines, late entrances. */
const LATE = `TITLE: x
CAST: cup = t1 | Cup | the detective | voice=noir | intro=a
CAST: salt = paper:salt | Salt | the salt | voice=brass | intro=a
CAST: tray = t2 | Red | a witness | voice=hush | intro=a
CAST: air = paper:wind | Air | the air | voice=honey | intro=a

SCENE: proof | who=salt
*! fx salt shrink little
salt (shocked): My... my MUSCLES! Where did they go?
cup (calm): Up here, salt can seem up to thirty percent weaker.
* enter tray left
* fx tray glow red
tray (proud): MMM!

SCENE: button
air (shocked): No!
cup (grumpy): Yes.
tray (smug, to air): Mmm. And now a very long sentence that nobody expected from somebody who only ever says one single word in a film.
* arrest air
salt (sad): Oh.
`;

const PLAYS = [['bath', bathScript], ['onion', onionScript], ['a play full of late entrances', LATE]] as const;
describe.each(PLAYS)('the coverage of %s', (_, text) => {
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

describe.each(PLAYS)('whoever matters is seen: %s', (_, text) => {
  const { script } = readScript(text), roles = script.header.cast.map((r) => r.id);
  for (const scene of script.scenes) for (const narrow of [false, true]) for (const tighten of [false, true]) {
    it(`in scene ${scene.n} (${scene.piece})${narrow ? ' on a phone' : ''}${tighten ? ', ever closer' : ''}`, () => {
      const { beats, length } = timeBeats({ ...scene, clips: [], drawn: [], pins: [] }, { head: 0.6, tail: 0.6 });
      const o = { seed: scene.n, cast: roles, narrow, tighten, subjects: ({ beat }: (typeof beats)[number]) => (isLine(beat) ? [] : beat.args.filter((a) => roles.includes(a))) };
      const shots = cover(beats, length, o), must = musts(beats, o);
      expect(must.length).toBeGreaterThanOrEqual(beats.filter(({ beat }) => isLine(beat) && roles.includes(beat.who)).length);
      const missed = (list: readonly Shot[]) => must.flatMap((m) => list.filter((s) => s.a < m.b - 0.1 && s.b > m.a + 0.1 && !s.who.includes(m.who)).map((s) => `${m.who} at ${s.a.toFixed(1)}`));
      expect(missed(shots)).toEqual([]);
      // and even when a set piece has turned the camera away from everybody but the first
      expect(missed(inSight(shots.map((s) => ({ ...s, who: [roles[0]!] })), must, roles))).toEqual([]);
    });
  }
});

it('waits with a card until the sentence is finished', () => {
  const shot = (a: number, b: number, who: string[]): Shot => ({ a, b, who, size: 'medium', yaw: 0, via: 'cut' });
  const shots = inSight([shot(0, 4, ['mama']), shot(4, 7, ['pin:f1'])], [{ who: 'mama', a: 1, b: 4.6 }], ['mama']);
  expect(shots.map((s) => [s.a, s.b, ...s.who])).toEqual([[0, 4.6, 'mama'], [4.6, 7, 'pin:f1']]);
});
