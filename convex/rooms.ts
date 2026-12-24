import { v } from 'convex/values';
import BALLOTS from '../shared/ballots.json';
import type { Mark } from '../shared/types';
import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, mutation } from './_generated/server';
import { byCode, newCode, roomBy } from './lib/codes';
import { checkDevice, limiter } from './lib/limits';
import { DAY } from './lib/time';
import { mark } from './schema';

type Db = { db: QueryCtx['db'] };

/** What the vote is about. `right` is for the backend only, until the film has said it. */
export interface Ballot {
  question: string;
  ask: string | null;
  choices: { text: string }[];
  /** -1: a film without a vote. */
  right: number;
}

const ballotOfShow = ({ question, sheet }: Doc<'shows'>): Ballot => ({
  question, ask: sheet?.ask || null, choices: (sheet?.choices ?? []).map(({ text }) => ({ text })), right: sheet?.choices.findIndex((c) => c.right) ?? -1,
});

async function ballotOfFilm(ctx: Db, film: string): Promise<Ballot | null> {
  const kept = Object.hasOwn(BALLOTS, film) && BALLOTS[film as keyof typeof BALLOTS];
  if (kept) return { ...kept, choices: kept.choices.map((text) => ({ text })) };
  const show = await byCode(ctx, film);
  return show?.status === 'done' ? ballotOfShow(show) : null;
}

/** Where one votes with this code: at a show while the family watches it, or in a room where a finished film is playing. */
export async function polls(ctx: Db, code: string): Promise<(Ballot & { id: Id<'shows'> | Id<'rooms'>; mark: Mark }) | null> {
  const show = await byCode(ctx, code);
  if (show) return { id: show._id, mark: show.mark, ...ballotOfShow(show) };
  const room = await roomBy(ctx, code), ballot = room && (await ballotOfFilm(ctx, room.film));
  return ballot ? { id: room._id, mark: room.mark, ...ballot } : null;
}

/** A finished film is playing somewhere, and other phones may vote along. null: this film has no vote, or too many rooms are open. */
export const open = mutation({
  args: { device: v.string(), film: v.string() },
  handler: async (ctx, { device, film }): Promise<string | null> => {
    const ballot = await ballotOfFilm(ctx, film);
    if (!ballot || ballot.right < 0 || ballot.choices.length < 2) return null;
    if (!(await limiter.limit(ctx, 'room', { key: checkDevice(device) })).ok || !(await limiter.limit(ctx, 'roomsOfAll')).ok) return null;
    const code = await newCode(ctx);
    await ctx.db.insert('rooms', { code, device, film, mark: 'before', expiresAt: Date.now() + DAY });
    return code;
  },
});

const ORDER = ['before', 'guess', 'voted', 'revealed', 'finished'] as const;
export const isLater = (a: Mark, b: Mark): boolean => ORDER.indexOf(a) > ORDER.indexOf(b);

/** How far the film has come. Only the screen on which it plays says so, and it never goes back. */
const markRoom = mutation({
  args: { device: v.string(), code: v.string(), mark },
  handler: async (ctx, a): Promise<null> => {
    const room = await roomBy(ctx, a.code);
    if (room && room.device === a.device && isLater(a.mark, room.mark)) await ctx.db.patch(room._id, { mark: a.mark });
    return null;
  },
});
export { markRoom as mark };

export async function removeVotes(ctx: MutationCtx, id: Id<'shows'> | Id<'rooms'>) {
  for (const row of await ctx.db.query('votes').withIndex('by_show', (q) => q.eq('show', id)).collect()) await ctx.db.delete(row._id);
}
