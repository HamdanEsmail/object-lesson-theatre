import type { Pieces } from './api';
import { guess } from './guess';
import { inside } from './inside';
import { button } from './button';
import { end } from './end';
import { entrance } from './entrance';
import { evidence } from './evidence';
import { grill } from './grill';
import { meet, quarrel } from './meet';
import { proof } from './proof';
import { run } from './run';
import { secret } from './secret';
import { truth } from './truth';
import { stars } from './stars';
import { title } from './title';
import { wake } from './wake';

/** Every piece that a writer may name (PIECES in shared/words.ts), and the two that come by themselves. */
export const STAGINGS: Pieces = {
  wake, title, stars, meet, entrance, quarrel, grill, secret, evidence, inside, run, guess, proof, truth, button, end,
};
