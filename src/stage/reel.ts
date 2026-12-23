import type { ReadyScene } from '@shared/types';
import { isLine } from '../../shared/script';
import type { Caption } from './api';
import { collecting } from './afterwards';
import { hash, seedOf } from './math';
import { type Steps, atOnce, tidying } from './chores';
import type { Production, Props } from './film';
import type { Staging } from './pieces/api';
import { STAGINGS } from './pieces';
import { type TimedBeat, timeBeats } from './timing';

export interface Voice {
  seconds: number;
  loudness: Float32Array;
  play(at: number): () => void;
}

/** One scene, ready to be drawn at any second. */
export interface Reel {
  scene: ReadyScene;
  staging: Staging;
  beats: TimedBeat[];
  length: number;
  voices: ReadonlyMap<number, Voice>;
  props: Props;
}

export const stage = (film: Production, scene: ReadyScene, voices?: ReadonlyMap<number, Voice>): Reel => atOnce(staging(film, scene, voices));

/**
 * Everything that a scene needs, in steps. Between them the table or another scene is on the screen: nothing of this one may
 * be seen there, and a picture that is shown before it is painted would stay black on the graphics card.
 */
export const staging = (film: Production, scene: ReadyScene, voices: ReadonlyMap<number, Voice> = new Map()): Steps<Reel> => tidying(making(film, scene, voices), () => film.veil());

function* making(film: Production, scene: ReadyScene, voices: ReadonlyMap<number, Voice>): Steps<Reel> {
  film.learn(scene.drawn);
  // The papers first, one by one: cutting them out takes the longest.
  for (const word of new Set([...Object.values(scene.opts), ...scene.beats.flatMap((b) => (isLine(b) ? [] : b.args))])) {
    if (!word) continue;
    film.cut(word);
    yield;
  }
  const piece = STAGINGS[scene.piece], { beats, length } = timeBeats(scene, piece.gaps);
  const timed = new Map(beats.map((b) => [b.index, b]));
  const props: Props = new Set(), [made, paintings] = collecting(() => film.during(props, () => piece.make({
    film, scene, beats, length, seed: film.seed + scene.n * 17 + seedOf(scene.piece),
    loudness(beat, u) {
      const t = timed.get(beat);
      if (!t) return 0;
      const voice = voices.get(beat);
      return voice ? (voice.loudness[Math.floor((u - t.a) * 50)] ?? 0) : babble(u - t.a, t.b - t.a, beat + scene.n * 9);
    },
  })));
  yield;
  for (const paint of paintings) {
    paint();
    yield;
  }
  if (made.settle) yield* made.settle();
  return { scene, staging: made, beats, length, voices, props };
}

/** Everything of a reel goes to the graphics card, and then it is played in front of nobody: that finds what is missing. */
export function* rehearsing(film: Production, reel: Reel, may: () => boolean): Steps<void> {
  yield* film.world.warming(reel.props);
  for (const [i, k] of REHEARSED.entries()) {
    if (!may()) return;
    film.world.unseen(() => project(film, reel, reel.length * k), i < 2);
    film.veil();
    yield;
  }
}
const REHEARSED = [0.04, 0.5, 0.2, 0.35, 0.65, 0.8, 0.96];

/** Without a voice the mouth moves in syllables, five a second, some louder than others. */
function babble(q: number, long: number, seed: number): number {
  if (q < 0 || q > long) return 0;
  const n = q * 5.2, loud = 0.35 + 0.65 * hash(Math.floor(n) + seed);
  return loud * Math.abs(Math.sin(n * Math.PI)) * (hash(Math.floor(n / 6) + seed) > 0.12 ? 1 : 0.15);
}

/** Draws second `u` of a scene. `shut` closes the curtain in front of it, because the next scene is late. */
export function project(film: Production, reel: Reel, u: number, shut = 0): void {
  film.veil();
  const cam = film.during(reel.props, () => reel.staging.draw(u));
  if (shut > 0) film.front.draw(u, shut, shut);
  film.world.aim(cam);
  film.world.shoot();
}

export function captionAt(film: Production, reel: Reel, u: number): Caption | null {
  if (reel.scene.piece === 'title' && film.world.aspect >= 1) return null; // the stage itself shows title and tagline
  const now = reel.beats.findLast(({ beat, a, b }) => isLine(beat) && u >= a - 0.05 && u < b + 0.35);
  if (!now || !isLine(now.beat)) return null;
  const { who, text } = now.beat;
  return { who, name: film.role(who)?.name ?? '', text };
}
