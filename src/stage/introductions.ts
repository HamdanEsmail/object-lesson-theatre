import type { Clip, Header, Line, ReadyScene } from '@shared/types';
import type { PieceId } from '@shared/words';
import { isLine, isMove, lineSeconds } from '../../shared/script';
import { type Gaps, type TimedBeat, timeBeats } from './timing';

/**
 * Nobody waits for five star cards any more. The story begins, and where somebody new has a word the film stands still, the
 * card slams in beside the face, the narrator says who that is, and the film runs on. It never tears a question from its
 * answer, and it does not try to introduce everybody: the captions name them too. The server still sends one
 * scene with all the lines for the cards; here they are taken out of it and dealt to the scenes. Plain arithmetic, so it
 * can be tested without a stage.
 */
export interface Freeze {
  role: string;
  /** Which card: the place of the role in the cast. */
  card: number;
  /** The second of the scene in which the film stops, and for how long. */
  at: number;
  long: number;
  /** What the narrator says meanwhile. */
  line: Line;
  clip: Clip | null;
}

/** From the stop to the first word of the narrator, and from the last word until the film runs on. */
export const CARD_IN = 0.24, CARD_OUT = 0.2;
/** Lines of the narrator are no lines of the scene. Their voices are found under these numbers. */
export const CARD_BEAT = 1000;

/** The table is no theatre yet, the paper model explains, the proof is the proof. */
const NEVER: ReadonlySet<PieceId> = new Set(['wake', 'title', 'stars', 'inside', 'proof']);
/** After a word, before a word, and around the silence of the big moment. */
const AFTER = 0.04, BEFORE = 0.12, HUSH = 0.75;
/** Two old friends may be introduced together when the story begins. Later on a scene stops once. */
const most = (piece: PieceId): number => (piece === 'meet' ? 2 : 1);
/** Whoever has been talking for longer than so many scenes needs no introduction any more. */
const NEWCOMER = 2;
/** A question wants its answer, and somebody who was interrupted wants to go on: no card comes between them. */
const waits = (text: string): boolean => /(\?|…|\.\.\.?|[-–—])["”’')]*$/.test(text.trim());

/** A gentle film shows its cast sitting side by side; in all others the scene with the cards is passed over. */
export const passedOver = (scene: ReadyScene, gentle: boolean): boolean => !!scene.skip || (scene.piece === 'stars' && !gentle);

/**
 * Who is introduced in scene `n`, and when. That follows from the scenes before it, so null as long as one of them is missing.
 */
export function introductions(n: number, scenes: ReadonlyMap<number, ReadyScene>, cast: Header['cast'], gapsOf: (piece: PieceId) => Gaps): Freeze[] | null {
  const cards = new Map<string, Pick<Freeze, 'card' | 'line' | 'clip'>>(), known = new Map<string, number>();
  let found: Freeze[] = [];
  for (let m = 0; m <= n; m++) {
    const scene = scenes.get(m);
    if (!scene) return null;
    found = [];
    if (scene.skip) continue;
    if (scene.piece === 'stars') scene.beats.forEach((line, card) => {
      const role = cast[card];
      if (role && isLine(line)) cards.set(role.id, { card, line, clip: scene.clips.find((c) => c.beat === card) ?? null });
    });
    // From the vote on everybody wants to know the answer, not who is who.
    if (scene.piece === 'guess') cards.clear();
    if (NEVER.has(scene.piece)) continue;
    const { beats } = timeBeats(scene, gapsOf(scene.piece));
    for (const { role, at } of stops(scene, beats, (id) => cards.has(id))) {
      const card = cards.get(role)!;
      cards.delete(role);
      found.push({ role, at, ...card, long: CARD_IN + (card.clip?.seconds ?? lineSeconds(card.line.text)) + CARD_OUT });
    }
    for (const id of new Set(scene.beats.flatMap((b) => (isLine(b) ? [b.who] : [])))) {
      known.set(id, (known.get(id) ?? 0) + 1);
      if (known.get(id)! >= NEWCOMER) cards.delete(id);
    }
  }
  return found;
}

/** The moments of one scene in which somebody new can be introduced, in their order. Without a good one the talk goes on. */
function stops({ piece, opts }: ReadyScene, beats: readonly TimedBeat[], isNew: (id: string) => boolean): { role: string; at: number }[] {
  const found: { role: string; at: number }[] = [];
  const lines = beats.flatMap(({ beat, a, b }) => (isLine(beat) ? [{ who: beat.who, a, b, open: waits(beat.text) }] : [])), big = beats.filter((b) => isMove(b.beat) && b.beat.big);
  const calm = (t: number) => !big.some((b) => t > b.a - HUSH && t < b.b);
  /** Two cards with no word between them are a list again. */
  const alone = (t: number) => found.every((f) => lines.some((l) => l.a > Math.min(t, f.at) && l.a < Math.max(t, f.at)));
  const stop = (role: string, moments: number[]) => {
    const at = moments.find((t) => calm(t) && alone(t));
    if (at !== undefined) found.push({ role, at });
  };
  // Whoever flies in through the door is introduced on the threshold, before anybody says a word.
  if (piece === 'entrance' && opts.who && isNew(opts.who) && beats[0]) stop(opts.who, [beats[0].a - BEFORE]);
  for (const { who } of lines) {
    if (found.length >= most(piece)) break;
    if (!isNew(who) || found.some((f) => f.role === who)) continue;
    stop(who, lines.flatMap((l, i) => (l.who !== who ? [] : [...(lines[i - 1]?.open ? [] : [l.a - BEFORE]), ...(l.open ? [] : [l.b + AFTER])])));
  }
  return found.sort((a, b) => a.at - b.at);
}

/** Where the scene is at second `t` of the film: its own second `u`, and the card that is shown there since `q` seconds. */
export function momentOf(freezes: readonly Freeze[], t: number): { u: number; freeze: Freeze | null; q: number } {
  let late = 0;
  for (const freeze of freezes) {
    const q = t - freeze.at - late;
    if (q < 0) break;
    if (q < freeze.long) return { u: freeze.at, freeze, q };
    late += freeze.long;
  }
  return { u: t - late, freeze: null, q: 0 };
}

/** When something of the scene happens in the film. */
export const delayed = (freezes: readonly Freeze[], u: number): number => freezes.reduce((t, f) => (f.at <= u ? t + f.long : t), u);

/** The beats of the scene and the lines on the cards, all in the time of the film. */
export function withCards(freezes: readonly Freeze[], beats: readonly TimedBeat[]): TimedBeat[] {
  const cards = freezes.map((f): TimedBeat => {
    const from = delayed(freezes, f.at) - f.long;
    return { index: CARD_BEAT + f.card, beat: f.line, a: from + CARD_IN, b: from + f.long - CARD_OUT };
  });
  return [...beats.map((b) => ({ ...b, a: delayed(freezes, b.a), b: delayed(freezes, b.b) })), ...cards].sort((x, y) => x.a - y.a);
}
