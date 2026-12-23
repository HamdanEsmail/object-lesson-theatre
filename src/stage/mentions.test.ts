import { describe, expect, it } from 'vitest';
import { isLine, readScript } from '../../shared/script';
import { bathScript } from '../../shared/examples/bath';
import { onionScript } from '../../shared/examples/onion';
import { mentionsOf } from './mentions';
import { timeBeats } from './timing';

const namedIn = (text: string, piece: string) => {
  const { script } = readScript(text), scene = script.scenes.find((s) => s.piece === piece)!;
  const { beats } = timeBeats({ ...scene, clips: [], drawn: [], pins: [] }, { head: 0.6, tail: 0.6 });
  return { beats, found: mentionsOf(beats, script.header) };
};

describe('whom a line names', () => {
  it('knows somebody by a part of the name and by the part they play', () => {
    const { found } = namedIn(bathScript, 'meet');
    expect(found.filter((m) => m.who === 'nella').slice(-2).map((m) => m.id)).toEqual(['water', 'butter']);
  });
  it('finds things on paper as well', () => {
    expect(namedIn(onionScript, 'truth').found.map((m) => m.id)).toEqual(['drops', 'mama', 'knife']);
  });
  it('never gives away what a role really is', () => {
    expect(namedIn(bathScript, 'evidence').found.map((m) => m.id)).not.toContain('sugar');
  });
  it('says it while the word is spoken, and never of the speaker', () => {
    for (const piece of ['wake', 'meet', 'grill', 'truth', 'button']) {
      const { beats, found } = namedIn(bathScript, piece);
      for (const m of found) {
        const line = beats.find((b) => b.index === m.index)!;
        expect(isLine(line.beat)).toBe(true);
        expect(m.id).not.toBe(m.who);
        expect(m.a).toBeGreaterThan(line.a - 0.2);
        expect(m.a).toBeLessThan(line.b);
      }
    }
  });
});
