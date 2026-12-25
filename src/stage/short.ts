import type { ReadyScene } from '@shared/types';
import type { PieceId } from '@shared/words';
import { isLine, isMove } from '../../shared/script';
import type { Cue, Score } from './api';
import { type Gaps, type TimedBeat, timeBeats } from './timing';

/**
 * The short version of a film, to send to somebody: the table wakes up with its problem, the big moment, and the answer in
 * one sentence. Every play has these three by its own rules, so plain arithmetic finds them.
 */
export interface Cut {
  n: number;
  from: number;
  to: number;
}

/** The photo lies still for a blink before the first eye opens. */
const ASLEEP = 0.35;
/** Around the big moment, and how long it may take together with what somebody says to it. */
const BEFORE = 0.45, AFTER = 0.3, MOST = 9;
/** After the last word of a cut; less when somebody else speaks soon, because the camera is on its way to them already. */
const BREATH = 0.25, GAP = 0.2;
/** The stamp comes down, the sun rises, and one may enjoy it. */
const STAMP = 2.6;

type Timed = { scene: ReadyScene; beats: TimedBeat[]; length: number };
const linesOf = (t: Timed) => t.beats.filter((b) => isLine(b.beat));
/** The end of a cut after this word. */
const after = (t: Timed, word: TimedBeat): number => Math.min(word.b + BREATH, t.length, ...linesOf(t).filter((l) => l.a > word.a).map((l) => Math.max(word.b, l.a - GAP)));

/**
 * Null when a play has no beginning or no answer: then there is nothing to send. `gentle`: with an illness every sentence of
 * the answer counts, also the one that sends you to a doctor.
 */
export function cutsOf(scenes: readonly ReadyScene[], gapsOf: (piece: PieceId) => Gaps, gentle: boolean): Cut[] | null {
  const played = scenes.filter((s) => !s.skip).sort((a, b) => a.n - b.n);
  const timed = (scene: ReadyScene | undefined): Timed | null => scene ? { scene, ...timeBeats(scene, gapsOf(scene.piece)) } : null;
  const wake = timed(played.find((s) => s.piece === 'wake')), truth = timed(played.find((s) => s.piece === 'truth'));
  const problem = wake && linesOf(wake)[0], answer = truth && linesOf(truth)[0], last = truth && linesOf(truth).at(-1);
  if (!wake || !truth || !problem || !answer || !last) return null;
  const big = timed(played.find((s) => s.beats.some((b) => isMove(b) && b.big))), inside = timed(played.find((s) => s.piece === 'inside'));
  const middle = big ? moment(big) : inside && lastWord(inside);
  const until = answer === last || gentle ? Math.min(truth.length, last.b + STAMP) : after(truth, answer);
  return [
    { n: wake.scene.n, from: ASLEEP, to: after(wake, problem) },
    ...(middle ? [middle] : []),
    { n: truth.scene.n, from: Math.max(0, answer.a - 0.6), to: until },
  ];
}

/** The big move, and what somebody says to it if that does not take too long. */
function moment(t: Timed): Cut {
  const big = t.beats.find(({ beat }) => isMove(beat) && beat.big)!, from = Math.max(0, big.a - BEFORE);
  const word = linesOf(t).find((l) => l.a >= big.b - 0.1);
  const to = word && after(t, word) - from <= MOST ? after(t, word) : Math.min(big.b + AFTER, word ? Math.max(big.b, word.a - GAP) : t.length);
  return { n: t.scene.n, from, to };
}
/** A quiet film has no big moment. Its paper model shows the point with its last sentence. */
function lastWord(t: Timed): Cut | null {
  const line = linesOf(t).at(-1);
  if (!line) return null;
  const from = Math.max(0, line.a - BEFORE), moved = Math.max(line.b, ...t.beats.filter((b) => isMove(b.beat) && b.a < line.b).map((b) => b.b));
  return { n: t.scene.n, from, to: Math.min(t.length, from + MOST, moved + BREATH) };
}

/** What can be heard in the cuts, one after the other, in seconds from the beginning. `rest`: silence at the end, over which the music goes out. */
export function scoreOf(cuts: readonly Cut[], heard: (cut: Cut) => { scene: ReadyScene; beats: readonly TimedBeat[]; cues: readonly Cue[] }, rest: number): Score {
  const score: Score = { seconds: 0, voices: [], noises: [], tunes: [] };
  let start = 0;
  for (const cut of cuts) {
    const { scene, beats, cues } = heard(cut), at = (u: number) => start + Math.max(0, u - cut.from), within = (u: number) => u >= cut.from - 0.05 && u < cut.to;
    for (const clip of scene.clips) {
      const timed = beats.find((b) => b.index === clip.beat);
      if (!timed || !within(timed.a)) continue;
      const { beat } = timed;
      score.voices.push({ url: clip.url, at: at(timed.a), line: { part: clip.voice, mood: isLine(beat) ? beat.mood : undefined, seconds: clip.seconds } });
    }
    // Music that began before the cut is there from its beginning.
    const tune = cues.findLast((c) => c.tune !== undefined && c.t < cut.from);
    if (tune) score.tunes.push({ name: tune.tune ?? null, at: start });
    for (const c of cues) {
      if (!(c.t >= cut.from && c.t < cut.to)) continue;
      if (c.tune !== undefined) score.tunes.push({ name: c.tune, at: at(c.t) });
      if (c.noise) score.noises.push({ name: c.noise, at: at(c.t), gain: c.gain ?? 1 });
    }
    start += cut.to - cut.from;
  }
  score.seconds = start + rest;
  score.tunes.push({ name: null, at: score.seconds - Math.min(rest, 0.8) });
  return score;
}
