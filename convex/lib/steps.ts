import { type Infer, v } from 'convex/values';
import { internal } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import { type ActionCtx, type MutationCtx, type QueryCtx, internalMutation } from '../_generated/server';
import type { Step } from '../../shared/types';
import { partner } from '../schema';
import { type Call, call } from './calls';
import { spendLimit } from './money';
import { messageOf } from './report';

/**
 * Every step writes its start and its end, because the dressing room shows them with real seconds. The same two
 * writes reserve and settle what Claude costs, so that no call can be made without its place in the books.
 */

const owner = { show: v.optional(v.id('shows')), photo: v.optional(v.id('photos')) };
type Owner = { show?: Id<'shows'>; photo?: Id<'photos'> };
const plan = v.object({ key: v.string(), label: v.string(), partner, reserve: v.optional(v.number()) });
const outcome = v.object({
  step: v.id('steps'),
  /** What it really cost. Without it the books keep what was reserved: the most that is likely. */
  micros: v.optional(v.number()),
  note: v.optional(v.string()),
  /** When somebody else has done it than was planned. */
  partner: v.optional(partner),
  failed: v.optional(v.string()),
  calls: v.optional(v.array(call)),
  lost: v.optional(v.string()),
  spared: v.optional(v.string()),
});
export const ending = outcome;
export type Plan = Infer<typeof plan>;
export type Ending = Infer<typeof outcome>;

export class Closed extends Error {
  constructor() {
    super('the money for new shows is used up');
    this.name = 'Closed';
  }
}

async function book(ctx: MutationCtx, spent: number, reserved: number, mayFail: boolean): Promise<boolean> {
  if (!spent && !reserved) return true;
  const row = await ctx.db.query('spend').first();
  const now = { spent: (row?.spent ?? 0) + spent, reserved: Math.max(0, (row?.reserved ?? 0) + reserved) };
  if (mayFail && now.spent + now.reserved > spendLimit(Date.now())) return false;
  if (row) await ctx.db.patch(row._id, now);
  else await ctx.db.insert('spend', now);
  return true;
}

async function open(ctx: MutationCtx, of: Owner, { reserve = 0, ...step }: Plan): Promise<Id<'steps'> | null> {
  if (!(await book(ctx, 0, reserve, true))) return null;
  return ctx.db.insert('steps', { ...of, ...step, startedAt: Date.now(), endedAt: null, micros: reserve });
}

export async function close(ctx: MutationCtx, { step, micros, note, partner, failed, calls, lost, spared }: Ending) {
  const row = await ctx.db.get(step);
  if (!row || row.endedAt !== null) return;
  const real = micros ?? row.micros;
  await book(ctx, real, -row.micros, false);
  await ctx.db.patch(step, { endedAt: Date.now(), micros: real, ...(note && { note }), ...(partner && { partner }), ...(failed && { failed }), ...(calls?.length && { calls }), ...(lost && { lost }), ...(spared && { spared }) });
}

export const begin = internalMutation({ args: { of: v.object(owner), step: plan }, handler: (ctx, { of, step }) => open(ctx, of, step) });

/** Ends a step and begins the next one in the same breath. */
export const end = internalMutation({
  args: { of: v.object(owner), ended: outcome, next: v.optional(plan) },
  handler: async (ctx, { of, ended, next }): Promise<Id<'steps'> | null> => {
    await close(ctx, ended);
    return next ? open(ctx, of, next) : null;
  },
});

/** Whatever still runs when a photo or a show is given up. */
export async function closeAll(ctx: MutationCtx, of: Owner, failed: string) {
  for (const step of await stepsOf(ctx, of)) if (step.endedAt === null) await close(ctx, { step: step._id, failed });
}

const MOST_STEPS = 100;
export const stepsOf = (ctx: { db: QueryCtx['db'] }, of: Owner): Promise<Doc<'steps'>[]> =>
  of.show
    ? ctx.db.query('steps').withIndex('by_show', (q) => q.eq('show', of.show)).take(MOST_STEPS)
    : ctx.db.query('steps').withIndex('by_photo', (q) => q.eq('photo', of.photo)).take(MOST_STEPS);

/** What the visitor sees of a step: no costs, no reasons. */
export const stepView = ({ key, label, partner, startedAt, endedAt, note }: Doc<'steps'>): Step => ({
  key, label, partner, startedAt, endedAt, ...(note && { note }),
});

interface Spent {
  /** null: nobody knows, the reserved sum stays in the books. */
  micros: number | null;
  calls?: Call[];
}
export interface Paid<T> extends Spent {
  value: T;
}
/** A failure that still cost something. */
export class Costly extends Error {
  constructor(message: string, readonly micros: number | null, readonly calls: Call[] = []) {
    super(message);
    this.name = 'Costly';
  }
}

/** The steps of one photo or show, seen from the action that does the work. */
export class Log {
  constructor(private ctx: ActionCtx, private of: Owner) {}

  async begin(step: Plan): Promise<Id<'steps'>> {
    const id = await this.ctx.runMutation(internal.lib.steps.begin, { of: this.of, step });
    if (!id) throw new Closed();
    return id;
  }

  async end(ended: Ending): Promise<void> {
    await this.ctx.runMutation(internal.lib.steps.end, { of: this.of, ended });
  }

  async turn(ended: Ending, next: Plan): Promise<Id<'steps'>> {
    const id = await this.ctx.runMutation(internal.lib.steps.end, { of: this.of, ended, next });
    if (!id) throw new Closed();
    return id;
  }

  /** One step from start to end. */
  async run<T>(step: Plan, work: () => Promise<Paid<T>>, about?: (value: T) => Pick<Ending, 'note' | 'partner' | 'lost' | 'spared'>): Promise<T> {
    const id = await this.begin(step);
    try {
      const { value, ...spent } = await work();
      await this.end({ step: id, ...inTheBooks(spent), ...about?.(value) });
      return value;
    } catch (error) {
      await this.end({ step: id, failed: messageOf(error), ...inTheBooks(spentOn(error)) });
      throw error;
    }
  }
}

/** What an answer or a failure adds to its step: what it cost, if that is known, and who was asked for it. */
export const inTheBooks = (spent: Spent | null): Pick<Ending, 'micros' | 'calls'> =>
  spent ? { ...(spent.micros !== null && { micros: spent.micros }), ...(spent.calls && { calls: spent.calls }) } : {};
export const spentOn = (error: unknown): Spent | null => (error instanceof Costly ? error : null);
