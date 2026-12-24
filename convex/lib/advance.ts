import { CAN_ACT, type ShowProblem, type Thing } from '../../shared/types';
import { internal } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { tell } from '../telemetry';
import { EVERYBODY, countShow } from './limits';
import { closeAll } from './steps';
import { ownTable } from './tables';

/**
 * Two things have to come together: the photo that is cut and the question that is answered. Neither waits for the
 * other in a loop; whichever is finished last gives the next one its cue, right here.
 */

const FEWEST_ACTORS = 2;

/** The things that may play a part: well cut, and left on the table by the visitor. */
export const actors = (photo: Pick<Doc<'photos'>, 'things' | 'dropped'>): Thing[] =>
  photo.things.filter((t) => t.quality >= CAN_ACT && !photo.dropped.includes(t.id));

/** The table of a show as it is now, or null while it is still being cut. */
export async function tableOf(ctx: { db: QueryCtx['db'] }, show: Doc<'shows'>): Promise<{ things: Thing[]; place: string } | 'failed' | null> {
  if (show.table) {
    const table = ownTable(show.table);
    return table ? { things: table.things.filter((t) => t.quality >= CAN_ACT), place: table.name } : 'failed';
  }
  const photo = show.photo && (await ctx.db.get(show.photo));
  if (!photo || photo.status === 'failed') return 'failed';
  return photo.status === 'ready' ? { things: actors(photo), place: photo.place } : null;
}

export async function advance(ctx: MutationCtx, id: Id<'shows'>) {
  const show = await ctx.db.get(id);
  if (show?.status !== 'reading') return;
  const table = await tableOf(ctx, show);
  if (table === 'failed') return fail(ctx, show, 'error', 'We could not use this photo. Take another one, or pick one of our tables.', 'the photo failed');
  if (!table) return;
  if (show.open && !show.grumbling) {
    await ctx.db.patch(id, { grumbling: true });
    await ctx.scheduler.runAfter(0, internal.chain.show.grumble, { show: id });
  }
  if (!show.sheet || show.cast) return;
  if (table.things.length < FEWEST_ACTORS) {
    return fail(ctx, show, 'error', 'There are too few things left on the table for a play. Take a photo with more of them.', 'too few things');
  }
  await ctx.db.patch(id, { cast: table.things.map((t) => t.id) });
  await ctx.scheduler.runAfter(0, internal.chain.play.run, { show: id });
}

export async function photoIsReady(ctx: MutationCtx, photo: Id<'photos'>) {
  const waiting = await ctx.db.query('shows').withIndex('by_photo', (q) => q.eq('photo', photo)).take(10);
  for (const show of waiting) await advance(ctx, show._id);
}

export async function fail(ctx: MutationCtx, show: Doc<'shows'>, kind: ShowProblem, say: string, why: string, status: 'failed' | 'refused' = 'failed') {
  if (show.status !== 'reading' && show.status !== 'writing') return;
  await ctx.db.patch(show._id, { status, problem: { kind, say }, doneAt: Date.now() });
  await closeAll(ctx, { show: show._id }, why);
  // Before the writer has started a show has cost next to nothing, so it does not count. Reading in vain costs a little:
  // the family gets its show back, the house does not.
  if (!show.cast) await countShow(ctx, kind === 'no-sources' ? [show.device] : [show.device, EVERYBODY], show.createdAt, -1);
  await tell(ctx, show._id);
}
