import type { SoundDesk } from '../api';
import type { PieceContext } from './api';

/** What all talking pieces ask first: which of the two films is this, and what does it sound like? */
export const soap = (ctx: PieceContext): boolean => ctx.film.kind === 'soap';
export const tuneOf = (ctx: PieceContext, tense: boolean): NonNullable<Parameters<SoundDesk['tune']>[0]> =>
  ctx.film.gentle ? 'gentle' : soap(ctx) ? (tense ? 'soap-tension' : 'soap-love') : tense ? 'noir-tension' : 'noir-office';
