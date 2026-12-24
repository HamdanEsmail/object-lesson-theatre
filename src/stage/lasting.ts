import type { Colour, Effect } from '@shared/words';
import type { Film } from './pieces/api';

/**
 * What stays with somebody from one scene to the next: an apple that was cut stays cut, a candle that was blown out stays
 * out, and who turned grey is not brown again in the next picture. Feelings pass, so what only swells or trembles does not stay.
 */
export interface Lasting { who: string; effect: Effect; colour: Colour | undefined; amount: number }
/** Of those with the same word only the last one counts: who runs empty and is filled up again is full. */
const LASTS: Partial<Record<Effect, 'cut' | 'flame' | 'inside' | 'colour' | 'size' | 'folds' | 'whole' | 'firm' | 'eaten'>> = {
  open: 'cut', out: 'flame', lit: 'flame', fill: 'inside', drain: 'inside', tint: 'colour', grow: 'size', shrink: 'size', wrinkle: 'folds', smooth: 'folds',
  crack: 'whole', split: 'whole', melt: 'firm', bitten: 'eaten',
};
/** What takes back what: afterwards everything is as it was in the beginning. */
const UNDONE: Partial<Record<Effect, Effect>> = { drain: 'fill', grow: 'shrink', shrink: 'grow' };

const films = new WeakMap<Film, Map<number, Lasting[]>>();
/** Notes what happens in scene `n`, and tells what has happened in the scenes before it, in their order. */
export function lasting(film: Film, n: number, now: readonly Lasting[]): Lasting[] {
  let scenes = films.get(film);
  if (!scenes) films.set(film, (scenes = new Map()));
  scenes.set(n, now.filter((l) => l.effect in LASTS));
  return doneBefore(film, n);
}
/** What has happened for good in the scenes before scene `n`. */
export function doneBefore(film: Film, n: number): Lasting[] {
  const all = [...(films.get(film) ?? [])].filter(([m]) => m < n).toSorted(([a], [b]) => a - b).flatMap(([, list]) => list);
  const same = (a: Lasting, b: Lasting) => a.who === b.who && LASTS[a.effect] === LASTS[b.effect];
  return all.filter((l, i) => {
    // a second cut colours the flesh of the first, so there both count
    if (LASTS[l.effect] === 'cut') return true;
    const before = all.slice(0, i).findLast((x) => same(x, l));
    return !all.slice(i + 1).some((x) => same(x, l)) && !(before && UNDONE[l.effect] === before.effect);
  });
}
