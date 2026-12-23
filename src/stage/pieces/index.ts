import type { Pieces } from './api';
import { guess } from './guess';
import { inside } from './inside';
import { button, end, entrance, evidence, grill, meet, proof, quarrel, run, secret, truth } from './scenes';
import { stars } from './stars';
import { title } from './title';
import { wake } from './wake';

/** Every piece that a writer may name (PIECES in shared/words.ts), and the two that come by themselves. */
export const STAGINGS: Pieces = {
  wake, title, stars, meet, entrance, quarrel, grill, secret, evidence, inside, run, guess, proof, truth, button, end,
};
