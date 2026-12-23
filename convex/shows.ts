import { v } from 'convex/values';
import { MOST_LETTERS } from '../writer';
import { lastScene, plainEnding } from '../shared/script';
import type { Programme, ReadyScene, ShowProblem, ShowView } from '../shared/types';
import type { Voice } from '../shared/words';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { advance, fail, tableOf } from './lib/advance';
import { checkDevice, countShow, countTraffic, doors } from './lib/limits';
import { MICROS_A_CENT } from './lib/money';
import { close, closeAll, ending, stepView, stepsOf } from './lib/steps';
import { ownTable, tableView } from './lib/tables';
import { DAY, MINUTE, NEVER, SECOND } from './lib/time';
import { photoView } from './photos';
import { clip, grumble, header, kind, mark, paper, pin, problemKind, scene, sheet } from './schema';

type No = { no: { kind: ShowProblem; say: string } };
const no = (kind: ShowProblem, say: string): No => ({ no: { kind, say } });

export const ask = mutation({
  args: { device: v.string(), photoId: v.optional(v.string()), table: v.optional(v.string()), question: v.string(), kind },
  handler: async (ctx, a): Promise<{ code: string } | No> => {
    const device = checkDevice(a.device);
    const asked = a.question.replace(/\s+/g, ' ').trim().slice(0, MOST_LETTERS);
    if (asked.length < 4) return no('nonsense', 'Ask the table something first.');

    const photoId = a.photoId ? ctx.db.normalizeId('photos', a.photoId) : null;
    const photo = photoId && (await ctx.db.get(photoId));
    const table = !photo && a.table && ownTable(a.table) ? a.table : undefined;
    if (!table && (!photo || photo.device !== device || photo.status === 'failed')) {
      return no('error', 'This table is gone. Take a new photo, or pick one of ours.');
    }
    // A second tap on the button is not a second show.
    const before = await ctx.db.query('shows').withIndex('by_device', (q) => q.eq('device', device)).order('desc').first();
    const now = Date.now();
    if (before && before.asked === asked && before.kind === a.kind && before.photo === photo?._id && before.table === table && now - before.createdAt < MINUTE && before.status !== 'failed') {
      return { code: before.code };
    }
    const house = await doors(ctx, device);
    if (house.no) return { no: house.no };

    const show = await ctx.db.insert('shows', {
      code: await newCode(ctx), device, ...(table ? { table } : { photo: photo!._id }), kind: a.kind, asked, question: asked,
      tone: 'playful', status: 'reading', mark: 'before', open: false, grumbling: false, grumbles: [], seed: Math.floor(Math.random() * 2 ** 31),
      createdAt: now, keep: false, expiresAt: now + DAY,
    });
    // The photo has to live as long as the show.
    if (photo && photo.expiresAt < now + DAY) await ctx.db.patch(photo._id, { expiresAt: now + DAY });
    await countShow(ctx, device, now, 1);
    await ctx.scheduler.runAfter(0, internal.chain.show.prepare, { show });
    await ctx.scheduler.runAfter(SILENCE.before, internal.shows.watch, { show });
    return { code: (await ctx.db.get(show))!.code };
  },
});

/** Without letters and numbers that look alike. Easy to say across a table, too many to guess. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
async function newCode(ctx: MutationCtx): Promise<string> {
  for (;;) {
    const code = Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    if (!(await byCode(ctx, code))) return code;
  }
}
export const byCode = (ctx: { db: QueryCtx['db'] }, code: string): Promise<Doc<'shows'> | null> =>
  ctx.db.query('shows').withIndex('by_code', (q) => q.eq('code', code.toLowerCase().slice(0, 12))).unique();

export const view = query({
  args: { code: v.string(), device: v.string() },
  handler: async (ctx, { code, device }): Promise<ShowView | null> => {
    const show = await byCode(ctx, code);
    if (!show) return null;
    const photo = show.table ? tableView(show.table) : await photoOf(ctx, show);
    if (!photo) return null;
    const steps = await stepsOf(ctx, { show: show._id });
    return {
      code: show.code, kind: show.kind, tone: show.tone, question: show.question, status: show.status, mark: show.mark,
      yours: show.device === device,
      ...(show.problem && { problem: show.problem }),
      photo, grumbles: show.grumbles,
      ask: show.sheet?.ask || null,
      choices: choicesOf(show),
      header: show.header ?? null, last: show.last ?? null, hint: show.hint ?? null,
      programme: show.mark === 'finished' ? programmeOf(show) : null,
      steps: steps.map(stepView),
      cost: show.status === 'done' ? await costOfShow(ctx, show, steps) : null,
      keep: show.keep,
    };
  },
});

/** For a guest's phone that has seen the end. On its own it never asks earlier; the family that asked gets it with `view`. */
export const programme = query({
  args: { code: v.string() },
  handler: async (ctx, { code }): Promise<Programme | null> => {
    const show = await byCode(ctx, code);
    return show?.status === 'done' ? programmeOf(show) : null;
  },
});

async function photoOf(ctx: QueryCtx, show: Doc<'shows'>) {
  const photo = show.photo && (await ctx.db.get(show.photo));
  return photo ? photoView(ctx, photo, show.cast) : null;
}

export const choicesOf = (show: Doc<'shows'>) => (show.sheet?.choices ?? []).map(({ text }) => ({ text }));

function programmeOf({ sheet }: Doc<'shows'>): Programme | null {
  if (!sheet) return null;
  const step = (id: string) => sheet.facts.filter((f) => f.id === id).map((f) => f.simply ?? f.say);
  return {
    answer: sheet.answer, facts: sheet.facts, sources: sheet.sources, doubt: sheet.doubt?.text ?? null, tryIt: sheet.tryIt,
    right: sheet.choices.findIndex((c) => c.right), why: sheet.choices.map((c) => c.why),
    steps: [...new Set(sheet.chain.flatMap(step))].slice(0, 4),
  };
}

async function costOfShow(ctx: QueryCtx, show: Doc<'shows'>, steps: Doc<'steps'>[]) {
  const all = [...steps, ...(show.photo ? await stepsOf(ctx, { photo: show.photo }) : [])];
  const cents = Math.round((all.reduce((sum, s) => sum + s.micros, 0) / MICROS_A_CENT) * 10) / 10;
  return { cents, seconds: Math.round(((show.doneAt ?? show.createdAt) - show.createdAt) / SECOND) };
}

export const scenes = query({
  args: { code: v.string() },
  handler: async (ctx, { code }): Promise<ReadyScene[]> => {
    const show = await byCode(ctx, code);
    if (!show) return [];
    const rows = await ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', show._id)).take(20);
    return Promise.all(
      rows.map(async ({ scene, clips, drawn, pins, skip }) => {
        const urls = await Promise.all(clips.map((c) => ctx.storage.getUrl(c.file)));
        return {
          ...scene, drawn, pins, ...(skip && { skip }),
          clips: clips.flatMap(({ file: _, voice, ...clip }, i) => (urls[i] ? [{ ...clip, voice: voice as Voice | undefined, url: urls[i] }] : [])),
        };
      }),
    );
  },
});

const ORDER = ['before', 'guess', 'revealed', 'finished'] as const;
const markShow = mutation({
  args: { device: v.string(), code: v.string(), mark },
  handler: async (ctx, a): Promise<null> => {
    const show = await byCode(ctx, a.code);
    if (show && show.device === a.device && ORDER.indexOf(a.mark) > ORDER.indexOf(show.mark)) await ctx.db.patch(show._id, { mark: a.mark });
    return null;
  },
});
export { markShow as mark };

export const keep = mutation({
  args: { device: v.string(), code: v.string() },
  handler: async (ctx, a): Promise<null> => {
    const show = await byCode(ctx, a.code);
    if (!show || show.device !== a.device || show.keep) return null;
    await ctx.db.patch(show._id, { keep: true, expiresAt: NEVER });
    if (show.photo) await ctx.db.patch(show.photo, { expiresAt: NEVER });
    return null;
  },
});

// ---------------------------------------------------------------- for the actions that do the work

export const row = internalQuery({ args: { show: v.id('shows') }, handler: (ctx, { show }) => ctx.db.get(show) });

/** So many films back a name is still in the family's ears. */
const LATELY = 12;

/** What the writer of the play needs. The cast was frozen by `advance`. */
export const job = internalQuery({
  args: { show: v.id('shows') },
  handler: async (ctx, { show: id }) => {
    const show = await ctx.db.get(id);
    if (!show?.sheet || !show.cast || show.status !== 'reading') return null;
    const table = await tableOf(ctx, { ...show });
    if (!table || table === 'failed') return null;
    const all = show.photo ? ((await ctx.db.get(show.photo))?.things ?? []) : table.things;
    const lately = await ctx.db.query('shows').order('desc').take(LATELY);
    const used = lately.flatMap(({ header }) => (header ? [header.title, ...header.cast.map((r) => r.name)] : []));
    const often = lately.some((s) => s._id !== id && s.kind === show.kind && s.header && show._creationTime - s._creationTime < 55 * MINUTE);
    return { sheet: show.sheet, kind: show.kind, seed: show.seed, place: table.place, used: [...new Set(used)], often, things: all.filter((t) => show.cast!.includes(t.id)) };
  },
});

export const table = internalQuery({
  args: { show: v.id('shows') },
  handler: async (ctx, { show: id }) => {
    const show = await ctx.db.get(id);
    const found = show && (await tableOf(ctx, show));
    return show && found && found !== 'failed' ? { question: show.question, kind: show.kind, things: found.things } : null;
  },
});

export const passGate = internalMutation({
  args: { show: v.id('shows'), question: v.string(), gentle: v.boolean(), hint: v.union(v.string(), v.null()) },
  handler: async (ctx, { show, question, gentle, hint }) => {
    if ((await ctx.db.get(show))?.status !== 'reading') return;
    await ctx.db.patch(show, { open: true, question, tone: gentle ? 'gentle' : 'playful', ...(hint && { hint }) });
    await advance(ctx, show);
  },
});

export const grumbled = internalMutation({
  args: { show: v.id('shows'), grumbles: v.array(grumble) },
  handler: async (ctx, { show, grumbles }) => {
    if (await ctx.db.get(show)) await ctx.db.patch(show, { grumbles });
  },
});

export const answered = internalMutation({
  args: { show: v.id('shows'), sheet },
  handler: async (ctx, { show, sheet }) => {
    if ((await ctx.db.get(show))?.status !== 'reading') return;
    await ctx.db.patch(show, { sheet });
    await advance(ctx, show);
  },
});

export const opened = internalMutation({
  args: { show: v.id('shows'), header },
  handler: async (ctx, { show, header }) => {
    if (await ctx.db.get(show)) await ctx.db.patch(show, { header, last: lastScene(header) });
  },
});

export const giveUp = internalMutation({
  args: { show: v.id('shows'), kind: problemKind, say: v.string(), why: v.string(), refused: v.optional(v.boolean()) },
  handler: async (ctx, a) => {
    const show = await ctx.db.get(a.show);
    if (show) await fail(ctx, show, a.kind, a.say, a.why, a.refused ? 'refused' : 'failed');
  },
});

const readyScene = v.object({ scene, clips: v.array(clip), drawn: v.array(paper), pins: v.array(pin), skip: v.boolean() });

/** Lets scenes out, in the order in which they are played. false: this show is over, stop working on it. */
export const release = internalMutation({
  args: { show: v.id('shows'), scenes: v.array(readyScene), ended: v.array(ending), bytes: v.number(), done: v.boolean() },
  handler: async (ctx, { show: id, scenes, ended, bytes, done }): Promise<boolean> => {
    const show = await ctx.db.get(id);
    for (const step of ended) await close(ctx, step);
    if (!show || (show.status !== 'reading' && show.status !== 'writing')) {
      for (const { clips } of scenes) for (const { file } of clips) await ctx.storage.delete(file);
      return false;
    }
    await letOut(ctx, show, scenes, done);
    if (done) await closeAll(ctx, { show: id }, 'no longer needed');
    await countTraffic(ctx, bytes);
    return true;
  },
});

type Out = Omit<Doc<'scenes'>, '_id' | '_creationTime' | 'show' | 'n' | 'at'>;
async function letOut(ctx: MutationCtx, show: Doc<'shows'>, scenes: Out[], done: boolean) {
  const now = Date.now();
  for (const s of scenes) await ctx.db.insert('scenes', { ...s, show: show._id, n: s.scene.n, at: now });
  const first = show.status === 'reading' && scenes.length > 0;
  if (!first && !done) return;
  await ctx.db.patch(show._id, {
    ...(first && { curtainAt: now }),
    status: done ? 'done' : 'writing',
    ...(done && { doneAt: now, last: scenes.at(-1)?.scene.n ?? show.last }),
  });
}

/** How long nothing may happen: before the curtain, and when somebody is already watching. */
const SILENCE = { before: 4 * MINUTE, after: 90 * SECOND };

/** For the case that the action itself died. Every step inside of it has its own clock. */
export const watch = internalMutation({
  args: { show: v.id('shows') },
  handler: async (ctx, { show: id }) => {
    const show = await ctx.db.get(id);
    if (!show || (show.status !== 'reading' && show.status !== 'writing')) return;
    const steps = await stepsOf(ctx, { show: id });
    const last = Math.max(show.createdAt, ...steps.flatMap((s) => [s.startedAt, s.endedAt ?? 0]));
    const next = last + (show.status === 'reading' ? SILENCE.before : SILENCE.after);
    if (next > Date.now()) return void (await ctx.scheduler.runAt(next + SECOND, internal.shows.watch, { show: id }));
    if (show.status === 'reading' || !show.sheet) {
      return fail(ctx, show, 'error', 'The actors got lost on the way to the stage. Please ask again.', 'nothing happened any more');
    }
    const out = await ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', id)).take(20);
    const scenes = closingScenes(show.sheet, out.map((r) => r.scene), Math.max(...out.map((r) => r.n)) + 1);
    await letOut(ctx, show, scenes.map((s) => ({ scene: s, clips: [], drawn: [], pins: [], skip: false })), true);
  },
});

/** The plain answer and a bow; only the bow when the answer is already out. */
export function closingScenes(sheet: NonNullable<Doc<'shows'>['sheet']>, out: { piece: string }[], from: number) {
  const [truth, end] = plainEnding(sheet, from);
  return out.some((s) => s.piece === 'truth') ? [{ ...end!, n: from }] : [truth!, end!];
}

export const saveDraft = internalMutation({
  args: { show: v.id('shows'), drafts: v.array(v.object({ what: v.string(), text: v.string() })) },
  handler: async (ctx, { show, drafts }) => {
    for (const d of drafts) await ctx.db.insert('drafts', { show, what: d.what, text: d.text.slice(0, 100_000) });
  },
});

/** Everything about one show, for the builder: `npx convex run shows:dossier '{"code": "…"}'`. */
export const dossier = internalQuery({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const show = await byCode(ctx, code);
    if (!show) return null;
    const { device: _, ...rest } = show;
    const rowsOf = (id: Id<'shows'>) =>
      Promise.all([
        stepsOf(ctx, { show: id }), show.photo ? stepsOf(ctx, { photo: show.photo }) : [],
        ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', id)).take(20),
        ctx.db.query('drafts').withIndex('by_show', (q) => q.eq('show', id)).take(40),
      ]);
    const [steps, photoSteps, scenes, drafts] = await rowsOf(show._id);
    return { show: rest, steps, photoSteps, scenes, drafts };
  },
});
