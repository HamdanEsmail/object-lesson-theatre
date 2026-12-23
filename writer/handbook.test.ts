import { describe, expect, it } from 'vitest';
import { bathSheet } from '../shared/examples/bath';
import { onionSheet } from '../shared/examples/onion';
import { lint, lintOpening, placeOfBigMoment } from '../shared/lint';
import { RIGS } from '../shared/rigs';
import { readScript } from '../shared/script';
import type { Header, Sheet } from '../shared/types';
import { ACTS, ARTS, AUTOMATIC, COLOURS, EFFECTS, GESTURES, MOODS, PIECES, VOICES, WEARS, type FilmKind, type PieceId } from '../shared/words';
import { gentleFacts, gentleQuestion, gentleScript } from './gentle';
import { SPARKS, handbook, sparks } from './handbook';

const kinds: FilmKind[] = ['soap', 'detective'];
const word = (w: string) => new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`, 'm');

describe('the handbook', () => {
  it.each(kinds)('of the %s knows every word that the reader knows', (kind) => {
    const book = handbook(kind);
    const vocabulary = book.slice(book.indexOf('# The vocabulary'), book.indexOf('# Two films'));
    for (const table of [MOODS, GESTURES, WEARS, VOICES, ACTS, EFFECTS, ARTS, RIGS]) {
      for (const w of Object.keys(table)) expect(vocabulary, w).toMatch(word(w));
    }
    for (const c of COLOURS) expect(vocabulary).toMatch(word(c));
    for (const rig of Object.values(RIGS)) for (const v of Object.values(rig.verbs)) expect(vocabulary).toContain(v.does);
    for (const [id, p] of Object.entries(PIECES)) {
      if (AUTOMATIC.includes(id as PieceId)) continue;
      expect(vocabulary.includes(`\n${id} |`) || vocabulary.includes(`\n${id}\n`), id).toBe(Boolean(p[kind]));
    }
  });

  it('puts the model of the chosen film first, and always both', () => {
    for (const kind of kinds) {
      const book = handbook(kind);
      const [soap, detective] = [book.indexOf('TITLE: Toxic Love'), book.indexOf('TITLE: The Big Soak')];
      expect(Math.min(soap, detective)).toBeGreaterThan(0);
      expect(soap < detective).toBe(kind === 'soap');
    }
  });

  it.each(kinds)('of the %s only recommends orders of scenes that the rules allow', (kind) => {
    const plans = [...handbook(kind).matchAll(/^- [^:\n]+: (wake, .*end)$/gm)].map((m) => m[1]!.split(', ') as PieceId[]);
    expect(plans.length).toBeGreaterThanOrEqual(5);
    const { header } = readScript(`TITLE: A\nSCENE: wake`).script;
    for (const plan of plans) {
      const about = lintOpening({ ...header, plan } as Header, onionSheet).filter((p) => p.where === 'plan');
      expect(about, plan.join()).toEqual([]);
      expect(placeOfBigMoment(plan)).not.toBeNull();
      for (const piece of plan) expect(PIECES[piece][kind], `${piece} in a ${kind}`).toBeTruthy();
    }
  });

  it('stays short enough to be read carefully', () => {
    // About four letters a token.
    for (const kind of kinds) expect(handbook(kind).length).toBeLessThan(40_000);
    expect(handbook('soap', 'gentle').length).toBeLessThan(26_000);
  });

  it('has a quiet model play for serious questions that keeps the quiet rules', () => {
    const { script, problems } = readScript(gentleScript);
    expect(problems).toEqual([]);
    const sheet: Sheet = {
      ...bathSheet, question: gentleQuestion, tone: 'gentle', secret: [], choices: [],
      facts: gentleFacts.map((f) => ({ ...f, quote: '', source: 0 })), chain: ['f1', 'f2'],
    };
    expect(lint(script, sheet)).toEqual([]);
    const book = handbook('detective', 'gentle');
    expect(book).toContain('TITLE: The Lamp Knows You');
    expect(book).not.toContain('Toxic Love');
    expect(book).not.toContain('sheriff');
  });
});

describe('the sparks', () => {
  it('are two different ones, the same for the same show', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 5000; seed += 7) {
      const [a, b] = sparks(seed);
      expect(a).not.toBe(b);
      expect(sparks(seed)).toEqual([a, b]);
      seen.add(a).add(b);
    }
    expect(seen.size).toBe(SPARKS.length);
  });
});
