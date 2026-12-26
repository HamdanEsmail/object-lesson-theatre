import { v } from 'convex/values';
import { writeScene } from '../writer';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, internalAction, internalMutation, internalQuery } from './_generated/server';
import { post, posted } from './lib/report';
import { stepsOf } from './lib/steps';
import { SECOND } from './lib/time';
import { type Words, traceOf } from './lib/trace';

/**
 * Every film is one trace in Sentry: who was called in which second, which model answered, how many tokens it took, what it cost,
 * what failed and what was thrown away. The question, the photo and the names of the things stay here.
 */
export const tell = async (ctx: MutationCtx, show: Id<'shows'>): Promise<void> => {
  if (process.env.SENTRY_DSN) await ctx.scheduler.runAfter(NOTES, internal.telemetry.send, { show });
};
/** So long after the last scene the writer's notes are put away as well. */
const NOTES = 5 * SECOND;

export const film = internalQuery({
  args: { show: v.id('shows') },
  handler: async (ctx, { show: id }) => {
    const show = await ctx.db.get(id);
    if (!show) return null;
    const steps = [...(show.photo ? await stepsOf(ctx, { photo: show.photo }) : []), ...(await stepsOf(ctx, { show: id }))];
    return traceOf(show, steps, show.ours ? await wordsOf(ctx, show) : undefined);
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

/** For tools/real-show.mjs, which has the key of the house: nobody's words are in this film but ours, so Sentry may show them. */
export const ours = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const show = await ctx.db.query('shows').withIndex('by_code', (q) => q.eq('code', code)).unique();
    if (show) await ctx.db.patch(show._id, { ours: true });
  },
});

/** What the agents have said to each other in a film of our own, put together from what is left of it in the database. */
async function wordsOf(ctx: { db: QueryCtx['db'] }, show: Doc<'shows'>): Promise<Words> {
  const [scenes, drafts] = await Promise.all([
    ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', show._id)).take(20),
    ctx.db.query('drafts').withIndex('by_show', (q) => q.eq('show', show._id)).take(40),
  ]);
  const draft = (what: string) => drafts.filter((d) => d.what.startsWith(what)).at(-1)?.text ?? '';
  const things = show.photo ? ((await ctx.db.get(show.photo))?.things ?? []) : [];
  const { sheet } = show;
  return ({ key, lost, note }) => {
    const [who, n = '1'] = key.split('-');
    switch (who) {
      case 'gate': return { asked: show.asked, said: `Let it in: ${show.question}` };
      case 'look': return things.length ? { asked: '[a photo of a table] What is there to see?', said: things.map((t) => `${t.id}: ${t.name}`).join('\n') } : null;
      case 'search': return { asked: show.question, said: note ?? lost ?? 'nothing' };
      case 'sheet':
        if (lost) return { asked: show.question, said: draft(`sheet ${n}`) };
        return sheet ? { asked: `${show.question}\n\n[the pages: ${sheet.sources.map((s) => s.site).join(', ')}]`, said: [sheet.answer, ...sheet.facts.map((f) => `- ${f.say} ("${f.quote}")`)].join('\n') } : null;
      case 'grumble': return show.grumbles.length ? { asked: `${show.question}\n\n[the things on the table]`, said: show.grumbles.map((g) => `${g.thing}: ${g.text}`).join('\n') } : null;
      case 'script': {
        const problems = n === '2' ? `\n\nThis first version cannot be played as it is:\n${draft('problems of script 1')}` : '';
        return { asked: `[the answer sheet, the things on the table]${problems}`, said: draft(`script ${n}`) };
      }
      case 'check': {
        const repair = draft(`scene ${n}, repair`), scene = scenes.find((s) => s.n === Number(n))?.scene;
        if (repair) return { asked: repair.split('\n\nAFTER\n')[0]!, said: repair.split('\n\nAFTER\n')[1] ?? '' };
        return scene ? { asked: writeScene(scene), said: 'FINE' } : null;
      }
      default: return null;
    }
  };
}
