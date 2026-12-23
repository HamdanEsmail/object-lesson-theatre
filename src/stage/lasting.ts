import type { Colour, Effect } from '@shared/words';
import type { Film } from './pieces/api';

/** What stays with somebody from one scene to the next: an apple that was cut stays cut, a candle that was blown out stays out. */
export interface Lasting { who: string; effect: Effect; colour: Colour | undefined; amount: number }
const LASTS: ReadonlySet<string> = new Set<Effect>(['open', 'out', 'lit']);

const films = new WeakMap<Film, Map<number, Lasting[]>>();
/** Notes what happens in scene `n`, and tells what has happened in the scenes before it, in their order. */
export function lasting(film: Film, n: number, now: readonly Lasting[]): Lasting[] {
  let scenes = films.get(film);
  if (!scenes) films.set(film, (scenes = new Map()));
  scenes.set(n, now.filter((l) => LASTS.has(l.effect)));
  return doneBefore(film, n);
}
/** What has happened for good in the scenes before scene `n`. */
export const doneBefore = (film: Film, n: number): Lasting[] =>
  [...(films.get(film) ?? [])].filter(([m]) => m < n).toSorted(([a], [b]) => a - b).flatMap(([, list]) => list);
