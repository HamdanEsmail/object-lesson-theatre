import type { ReadyScene } from '@shared/types';
import { isLine } from '../../shared/script';
import type { Caption } from './api';
import { hash, seedOf } from './math';
import type { Production } from './film';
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
}

export function stage(film: Production, scene: ReadyScene, voices: ReadonlyMap<number, Voice> = new Map()): Reel {
  film.learn(scene.drawn);
  const piece = STAGINGS[scene.piece], { beats, length } = timeBeats(scene, piece.gaps);
  const timed = new Map(beats.map((b) => [b.index, b]));
  const staging = piece.make({
    film, scene, beats, length, seed: film.seed + scene.n * 17 + seedOf(scene.piece),
    loudness(beat, u) {
      const t = timed.get(beat);
      if (!t) return 0;
      const voice = voices.get(beat);
      return voice ? (voice.loudness[Math.floor((u - t.a) * 50)] ?? 0) : babble(u - t.a, t.b - t.a, beat + scene.n * 9);
    },
  });
  return { scene, staging, beats, length, voices };
}

/** Without a voice the mouth moves in syllables, five a second, some louder than others. */
function babble(q: number, long: number, seed: number): number {
  if (q < 0 || q > long) return 0;
  const n = q * 5.2, loud = 0.35 + 0.65 * hash(Math.floor(n) + seed);
  return loud * Math.abs(Math.sin(n * Math.PI)) * (hash(Math.floor(n / 6) + seed) > 0.12 ? 1 : 0.15);
}

/** Draws second `u` of a scene. `shut` closes the curtain in front of it, because the next scene is late. */
export function project(film: Production, reel: Reel, u: number, shut = 0): void {
  film.veil();
  const cam = reel.staging.draw(u);
  if (shut > 0) film.front.draw(u, shut, shut);
  film.world.aim(cam);
  film.world.shoot();
}

export function captionAt(film: Production, reel: Reel, u: number): Caption | null {
  const now = reel.beats.findLast(({ beat, a, b }) => isLine(beat) && u >= a - 0.05 && u < b + 0.35);
  if (!now || !isLine(now.beat)) return null;
  const { who, text } = now.beat;
  return { who, name: film.role(who)?.name ?? '', text };
}
