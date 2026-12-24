import { isMove } from './script';
import type { PinnedFact, Scene, Sheet } from './types';

/** One for every fact that a `pin` of the scene puts up, however often it does. */
export function pinsIn(scene: Scene, sheet: Sheet): PinnedFact[] {
  const named = new Set(scene.beats.flatMap((b) => (isMove(b) && b.verb === 'pin' ? b.args : [])));
  return sheet.facts.filter((f) => named.has(f.id)).map((f) => ({ fact: f.id, say: f.say, quote: f.quote, site: sheet.sources[f.source]?.site ?? '' }));
}
