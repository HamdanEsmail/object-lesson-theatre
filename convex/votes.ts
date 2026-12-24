import { v } from 'convex/values';
import type { Board, Mark, Round } from '../shared/types';
import type { Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, mutation, query } from './_generated/server';
import { slowDown } from './lib/limits';
import { polls } from './rooms';
import { round } from './schema';

/** Enough for a school class that guesses twice. */
const MOST_VOTES = 160;
/** Somebody has the page open and has not decided yet. */
const NOTHING_YET = -1;
const isOver = (mark: Mark) => mark === 'revealed' || mark === 'finished';

/** A first guess in the dressing room, the vote while the film stands still, and "now you explain it" afterwards. */
const isTimeFor = (round: Round, mark: Mark): boolean =>
  round === 'before' ? mark === 'before' : round === 'during' ? mark === 'guess' : isOver(mark);

type Poll = Id<'shows'> | Id<'rooms'>;
const votesOf = (ctx: { db: QueryCtx['db'] }, poll: Poll) =>
  ctx.db.query('votes').withIndex('by_show', (q) => q.eq('show', poll)).take(MOST_VOTES);
const voteOf = (ctx: { db: QueryCtx['db'] }, poll: Poll, voter: string, r: Round) =>
  ctx.db.query('votes').withIndex('by_show', (q) => q.eq('show', poll).eq('voter', voter).eq('round', r)).unique();

async function write(ctx: MutationCtx, show: Poll, voter: string, vote: { name: string; round: Round; choice: number }): Promise<boolean> {
  const mine = await voteOf(ctx, show, voter, vote.round);
  if (mine) {
    await ctx.db.patch(mine._id, vote);
    return true;
  }
  if ((await votesOf(ctx, show)).length >= MOST_VOTES) return false;
  await ctx.db.insert('votes', { show, voter, ...vote });
  return true;
}
const isVoter = (voter: string) => /^[\w-]{4,64}$/.test(voter);

/** false: too late, too early, or there is nothing to vote on. */
export const put = mutation({
  args: { code: v.string(), voter: v.string(), name: v.string(), round, choice: v.number() },
  handler: async (ctx, a): Promise<boolean> => {
    const poll = await polls(ctx, a.code);
    if (!poll || !isVoter(a.voter)) return false;
    if (!isTimeFor(a.round, poll.mark) || !Number.isInteger(a.choice) || a.choice < 0 || a.choice >= poll.choices.length) return false;
    await slowDown(ctx, 'vote', poll.id);
    return write(ctx, poll.id, a.voter, { name: a.name.replace(/\s+/g, ' ').trim().slice(0, 20) || 'Somebody', round: a.round, choice: a.choice });
  },
});

/** Somebody has opened the page to vote. The screen says how many are here and gives them time. */
export const sit = mutation({
  args: { code: v.string(), voter: v.string() },
  handler: async (ctx, { code, voter }): Promise<null> => {
    const poll = await polls(ctx, code);
    if (!poll || !isVoter(voter) || !(poll.mark === 'before' || poll.mark === 'guess') || (await voteOf(ctx, poll.id, voter, 'during'))) return null;
    await slowDown(ctx, 'vote', poll.id);
    await write(ctx, poll.id, voter, { name: '', round: 'during', choice: NOTHING_YET });
    return null;
  },
});

/** All that other phones get to know. `without` leaves out the votes of one device, which knows them already. */
export const board = query({
  args: { code: v.string(), without: v.optional(v.string()) },
  handler: async (ctx, { code, without }): Promise<Board | null> => {
    const poll = await polls(ctx, code);
    if (!poll) return null;
    const { question, ask, choices, mark, right } = poll;
    const rows = (await votesOf(ctx, poll.id)).filter((v) => !without || !(v.voter === without || v.voter.startsWith(`${without}-`)));
    return {
      question, ask, choices, mark, right: isOver(mark) && right >= 0 ? right : null,
      votes: rows.filter((v) => v.choice >= 0).map(({ name, round, choice }) => ({ name, round, choice })),
      thinking: rows.filter((v) => v.choice === NOTHING_YET).length,
    };
  },
});
