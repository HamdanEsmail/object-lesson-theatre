import { v } from 'convex/values';
import type { Board, Mark, Round } from '../shared/types';
import type { Id } from './_generated/dataModel';
import { type QueryCtx, mutation, query } from './_generated/server';
import { slowDown } from './lib/limits';
import { round } from './schema';
import { byCode, choicesOf } from './shows';

const MOST_VOTES = 90;
const isOver = (mark: Mark) => mark === 'revealed' || mark === 'finished';

/** A first guess in the dressing room, the vote while the film stands still, and "now you explain it" afterwards. */
const isTimeFor = (round: Round, mark: Mark): boolean =>
  round === 'before' ? mark === 'before' : round === 'during' ? mark === 'guess' : isOver(mark);

const votesOf = (ctx: { db: QueryCtx['db'] }, show: Id<'shows'>) =>
  ctx.db.query('votes').withIndex('by_show', (q) => q.eq('show', show)).take(MOST_VOTES);

/** false: too late, too early, or there is nothing to vote on. */
export const put = mutation({
  args: { code: v.string(), voter: v.string(), name: v.string(), round, choice: v.number() },
  handler: async (ctx, a): Promise<boolean> => {
    const show = await byCode(ctx, a.code);
    if (!show || !/^[\w-]{4,64}$/.test(a.voter)) return false;
    if (!isTimeFor(a.round, show.mark) || !Number.isInteger(a.choice) || a.choice < 0 || a.choice >= choicesOf(show).length) return false;
    await slowDown(ctx, 'vote', show._id);
    const name = a.name.replace(/\s+/g, ' ').trim().slice(0, 20) || 'Somebody';
    const mine = await ctx.db.query('votes')
      .withIndex('by_show', (q) => q.eq('show', show._id).eq('voter', a.voter).eq('round', a.round)).unique();
    if (mine) {
      await ctx.db.patch(mine._id, { name, choice: a.choice });
      return true;
    }
    if ((await votesOf(ctx, show._id)).length >= MOST_VOTES) return false;
    await ctx.db.insert('votes', { show: show._id, voter: a.voter, name, round: a.round, choice: a.choice });
    return true;
  },
});

/** All that other phones get to know. */
export const board = query({
  args: { code: v.string() },
  handler: async (ctx, { code }): Promise<Board | null> => {
    const show = await byCode(ctx, code);
    if (!show) return null;
    const votes = await votesOf(ctx, show._id);
    const right = show.sheet?.choices.findIndex((c) => c.right) ?? -1;
    return {
      question: show.question, ask: show.sheet?.ask || null, choices: choicesOf(show), mark: show.mark,
      right: isOver(show.mark) && right >= 0 ? right : null,
      votes: votes.map(({ name, round, choice }) => ({ name, round, choice })),
    };
  },
});
