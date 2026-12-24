import { v } from 'convex/values';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, internalAction, internalQuery } from './_generated/server';
import { MICROS_A_CENT } from './lib/money';
import { hex, post, posted } from './lib/report';
import { stepsOf } from './lib/steps';
import { SECOND } from './lib/time';

/**
 * Every film is one trace in Sentry: who worked in which second, what it cost, and what failed. That is where one sees which
 * partner the family has been waiting for. The question, the photo and the names of the things stay here.
 */
export const tell = async (ctx: MutationCtx, show: Id<'shows'>): Promise<void> => {
  if (process.env.SENTRY_DSN) await ctx.scheduler.runAfter(0, internal.telemetry.send, { show });
};

export const film = internalQuery({
  args: { show: v.id('shows') },
  handler: async (ctx, { show: id }) => {
    const show = await ctx.db.get(id);
    if (!show) return null;
    const steps = [...(show.photo ? await stepsOf(ctx, { photo: show.photo }) : []), ...(await stepsOf(ctx, { show: id }))];
    return traceOf(show, steps);
  },
});

export const send = internalAction({
  args: { show: v.id('shows') },
  handler: async (ctx, { show }): Promise<void> => {
    const trace = await ctx.runQuery(internal.telemetry.film, { show });
    if (trace) post('transaction', trace);
    await posted();
  },
});

type Film = Pick<Doc<'shows'>, 'kind' | 'tone' | 'status' | 'problem' | 'table' | 'createdAt' | 'curtainAt' | 'doneAt'>;
type Work = Pick<Doc<'steps'>, 'key' | 'partner' | 'startedAt' | 'endedAt' | 'failed' | 'micros'>;

/** develop.sentry.dev/sdk/foundations/transport/event-payloads/transaction */
export function traceOf(show: Film, steps: Work[]) {
  const trace_id = hex(32), film = hex(16), end = show.doneAt ?? show.createdAt;
  // The photo may be older than the question: a second film from the same table does not wait for the scissors again.
  const done = steps.filter((s) => s.endedAt !== null && s.startedAt >= show.createdAt - 120 * SECOND);
  const cents = (all: Work[]) => Math.round((all.reduce((sum, s) => sum + s.micros, 0) / MICROS_A_CENT) * 100) / 100;
  const status = (failed: unknown) => (failed ? 'internal_error' : 'ok');
  return {
    transaction: `film: ${show.kind}`,
    start_timestamp: Math.min(show.createdAt, ...done.map((s) => s.startedAt)) / SECOND, timestamp: Math.max(end, ...done.map((s) => s.endedAt!)) / SECOND,
    tags: { side: 'convex', kind: show.kind, tone: show.tone, outcome: show.problem?.kind ?? show.status, table: show.table ? 'ours' : 'photo' },
    contexts: { trace: { trace_id, span_id: film, op: 'film', status: status(show.status === 'failed'), data: { cents: cents(done) } } },
    ...(show.curtainAt && { measurements: { curtain: { value: (show.curtainAt - show.createdAt) / SECOND, unit: 'second' } } }),
    spans: done.map((s) => ({
      trace_id, span_id: hex(16), parent_span_id: film, op: s.partner.toLowerCase(), description: s.key, status: status(s.failed),
      start_timestamp: s.startedAt / SECOND, timestamp: s.endedAt! / SECOND, ...(s.micros > 0 && { data: { cents: cents([s]) } }),
    })),
  };
}
