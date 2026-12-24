import { HOUR, MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { ConvexError } from 'convex/values';
import { components } from '../_generated/api';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { WHOLE_SHOW, reserve, spendLimit } from './money';
import { DAY, dayInWords, dayOf, monthOf } from './time';

const showsADevice = () => Number(process.env.SHOWS_A_DEVICE ?? 2);
const TRAFFIC_LIMIT = 700e6;
export const EVERYBODY = 'all';
const dayLimit = () => Number(process.env.DAY_LIMIT ?? 10);

/** Against somebody who asks a thousand times. The numbers are far above what a family does in an evening. */
const PACES = {
  upload: { kind: 'token bucket', rate: 12, period: HOUR, capacity: 12 },
  uploadsOfAll: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 60 },
  /** Every photo costs a look by Claude, also when nobody asks anything afterwards. */
  uploadsADay: { kind: 'token bucket', rate: 100, period: DAY, capacity: 100 },
  warm: { kind: 'token bucket', rate: 1, period: 2 * MINUTE, capacity: 2 },
  warmOfAll: { kind: 'token bucket', rate: 30, period: HOUR, capacity: 15 },
  listen: { kind: 'token bucket', rate: 20, period: HOUR, capacity: 10 },
  listenOfAll: { kind: 'token bucket', rate: 120, period: HOUR, capacity: 60 },
  /** The code of the door has 32 bits. At this pace guessing it takes longer than the hackathon. */
  door: { kind: 'token bucket', rate: 30, period: HOUR, capacity: 30 },
  /** A whole class sits down, guesses and thinks again within a minute. */
  vote: { kind: 'token bucket', rate: 160, period: MINUTE, capacity: 160 },
  room: { kind: 'token bucket', rate: 30, period: HOUR, capacity: 12 },
  roomsOfAll: { kind: 'token bucket', rate: 600, period: HOUR, capacity: 200 },
} as const;
export const limiter = new RateLimiter(components.rateLimiter, PACES);

export async function slowDown(ctx: MutationCtx, name: keyof typeof PACES, key?: string) {
  const { ok } = await limiter.limit(ctx, name, key ? { key } : {});
  if (!ok) throw new ConvexError('That was a lot at once. Please wait a minute.');
}

/** A visitor has no account, only a random word that their browser made up. */
export function checkDevice(device: string): string {
  if (!/^[\w-]{8,64}$/.test(device)) throw new ConvexError('This browser did not say who it is. Please reload the page.');
  return device;
}

type Db = { db: QueryCtx['db'] };

const fact = (ctx: Db, key: string) => ctx.db.query('house').withIndex('by_key', (q) => q.eq('key', key)).unique();
const day = (ctx: Db, who: string, at: number) =>
  ctx.db.query('days').withIndex('by_day', (q) => q.eq('day', dayOf(at)).eq('who', who)).unique();

export const isGuest = async (ctx: Db, device: string): Promise<boolean> => (await fact(ctx, `guest:${device}`)) !== null;

export async function addToHouse(ctx: MutationCtx, key: string, n: number) {
  const row = await fact(ctx, key);
  if (row) await ctx.db.patch(row._id, { n: row.n + n });
  else await ctx.db.insert('house', { key, n });
}
/** Bytes of files that leave the house. */
export const countTraffic = (ctx: MutationCtx, bytes: number) => addToHouse(ctx, `traffic:${monthOf(Date.now())}`, bytes);

export interface Doors {
  no: { kind: 'closed' | 'limit'; say: string } | null;
  left: { you: number; today: number };
}

/** May this device start a new show, and how many are left? */
export async function doors(ctx: Db, device: string): Promise<Doors> {
  const now = Date.now();
  const guest = await isGuest(ctx, device);
  const today = Math.max(0, dayLimit() - ((await day(ctx, EVERYBODY, now))?.shows ?? 0));
  const you = Math.max(0, showsADevice() - ((await day(ctx, device, now))?.shows ?? 0));
  const left = guest ? { you: Math.max(you, 1), today: Math.max(today, 1) } : { you: Math.min(you, today), today };
  const closed = (say: string): Doors => ({ no: { kind: 'closed', say }, left: { you: 0, today: 0 } });

  if (process.env.DOOR && !guest) return closed('The theatre has not opened yet. Until then you can watch the recorded shows.');
  const spend = await ctx.db.query('spend').first();
  if ((spend?.spent ?? 0) + (spend?.reserved ?? 0) + WHOLE_SHOW > spendLimit(now)) {
    const later = reserve(now);
    return closed(later ? `The money for new shows is used up until ${dayInWords(later.until)}. The recorded shows still play.` : 'The money for new shows is used up. The recorded shows still play.');
  }
  if (((await fact(ctx, `traffic:${monthOf(now)}`))?.n ?? 0) > TRAFFIC_LIMIT) {
    return closed('So many people came that this month’s free data is used up. The recorded shows still play.');
  }
  if (guest) return { no: null, left };
  if (!you) return { no: { kind: 'limit', say: 'Those were your two new shows for today. Come back tomorrow, or watch a recorded one.' }, left };
  if (!today) return { no: { kind: 'limit', say: 'All new shows for today are taken. Come back tomorrow, or watch a recorded one.' }, left };
  return { no: null, left };
}

/** Counts a new show, or gives one back (-1) when the question was refused. */
export async function countShow(ctx: MutationCtx, whose: string[], at: number, n: 1 | -1) {
  for (const who of whose) {
    const row = await day(ctx, who, at);
    if (row) await ctx.db.patch(row._id, { shows: Math.max(0, row.shows + n) });
    else if (n > 0) await ctx.db.insert('days', { day: dayOf(at), who, shows: 1 });
  }
}
export const OLD_DAYS = 2 * DAY;
