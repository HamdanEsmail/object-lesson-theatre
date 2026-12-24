import { v } from 'convex/values';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { type ActionCtx, internalAction, internalMutation, internalQuery } from './_generated/server';
import { MINUTE, SECOND, sleep } from './lib/time';
import { messageOf, posted, report } from './lib/report';
import { address } from './partners/address';
import { daytona } from './partners/daytona';

/**
 * The sandboxes with the cutter. The free tier has room for two, and one cuts one photo at a time. They stop by
 * themselves after ten idle minutes; a stopped one starts about as fast as a new one, but keeps its place on the disk.
 */
const MOST = 2;
const PORT = 8000;
const LABEL = 'object-lesson';
const IDLE_MINUTES = 10;
/** Longer than any cut. If an action dies, its workshop is free again after that. */
const TAKEN = 95 * SECOND;
const QUEUE = 30 * SECOND;
const START = 40 * SECOND;
const CUT = 45 * SECOND;

const snapshot = () => process.env.WORKSHOP_SNAPSHOT ?? '';
const api = () => daytona(process.env.DAYTONA_API_KEY ?? '', address('https://app.daytona.io/api'));

type Claim = { workshop: Id<'workshops'>; sandbox: string | null } | null;

/** Takes a free workshop, or a place for a new one. null: both are busy. */
export const claim = internalMutation({
  args: { warming: v.boolean(), snapshot: v.string() },
  handler: async (ctx, a): Promise<Claim> => {
    const now = Date.now();
    const all = (await ctx.db.query('workshops').take(20)).filter((w) => w.snapshot === a.snapshot);
    const free = all.filter((w) => w.takenUntil < now).sort((x, y) => y.usedAt - x.usedAt)[0];
    if (free) {
      if (a.warming && now - free.usedAt < (IDLE_MINUTES - 2) * MINUTE && free.sandbox) return null; // still warm
      await ctx.db.patch(free._id, { takenUntil: now + TAKEN, warming: a.warming, usedAt: now });
      return { workshop: free._id, sandbox: free.sandbox ?? null };
    }
    // Somebody is starting one for whoever comes next. That is us, and a second one would not be faster.
    if (a.warming ? all.length > 0 : all.length >= MOST || all.some((w) => w.warming)) return null;
    const workshop = await ctx.db.insert('workshops', { snapshot: a.snapshot, takenUntil: now + TAKEN, warming: a.warming, usedAt: now });
    return { workshop, sandbox: null };
  },
});

export const built = internalMutation({
  args: { workshop: v.id('workshops'), sandbox: v.string() },
  handler: async (ctx, { workshop, sandbox }) => {
    if (await ctx.db.get(workshop)) await ctx.db.patch(workshop, { sandbox });
  },
});

/** Gives it back, or forgets it when it is broken. */
export const release = internalMutation({
  args: { workshop: v.id('workshops'), broken: v.boolean() },
  handler: async (ctx, { workshop, broken }) => {
    if (!(await ctx.db.get(workshop))) return;
    if (broken) await ctx.db.delete(workshop);
    else await ctx.db.patch(workshop, { takenUntil: 0, warming: false, usedAt: Date.now() });
  },
});

type Door = { url: string; headers: Record<string, string> };

/** Creates or starts the sandbox and waits until the cutter answers. */
async function ready(ctx: ActionCtx, workshop: Id<'workshops'>, sandbox: string | null): Promise<Door> {
  const until = Date.now() + START;
  let id = sandbox;
  if (id) {
    const { state } = await api().get(id);
    if (state === 'stopped' || state === 'archived') await api().start(id);
    if (state === 'error' || state === 'gone') id = null;
  }
  if (!id) {
    id = (await api().create({ snapshot: snapshot(), label: LABEL, stopAfterMinutes: IDLE_MINUTES })).id;
    await ctx.runMutation(internal.workshops.built, { workshop, sandbox: id });
  }
  let last = 'no answer yet';
  while (Date.now() < until) {
    try {
      const door = await api().door(id, PORT); // its token is new after every start
      const res = await fetch(`${door.url}/health`, { headers: door.headers, signal: after(6 * SECOND) });
      if (res.ok) return door;
      last = `health says ${res.status}`;
    } catch (error) {
      last = messageOf(error);
    }
    await sleep(500);
  }
  throw new Error(`the workshop did not open: ${last}`);
}

function after(ms: number): AbortSignal {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
}

export interface CutJob {
  photo: string; // base64
  things: { id: string; box: [number, number, number, number]; up: number }[];
}
export interface CutResult {
  things: { id: string; outline: number[]; box: { x: number; y: number; w: number; h: number }; colour: string; quality: number }[];
  empty: string; // base64
  /** All actors side by side as the audience will see them, each with its place in the list. An older workshop does not send it. */
  row?: string; // base64
}

/**
 * Cuts in the first workshop that is free. The workshop gets ready while Claude is still looking for things, so the job
 * comes as a promise. With a broken workshop it tries once more in another.
 */
export async function cutOut(ctx: ActionCtx, job: Promise<CutJob>): Promise<CutResult> {
  job.catch(() => {}); // it is awaited below, but maybe only after it has failed
  const waitUntil = Date.now() + QUEUE;
  for (let tries = 1; ; ) {
    const got: Claim = await ctx.runMutation(internal.workshops.claim, { warming: false, snapshot: snapshot() });
    if (!got) {
      if (Date.now() > waitUntil) throw new Error('both workshops are busy');
      await sleep(1500);
      continue;
    }
    const giveBack = (broken: boolean) => ctx.runMutation(internal.workshops.release, { workshop: got.workshop, broken });
    let body: CutJob | null = null;
    try {
      const door = await ready(ctx, got.workshop, got.sandbox);
      body = await job.catch(() => null);
      if (body) {
        const result = await cut(door, body);
        await giveBack(false);
        return result;
      }
    } catch (error) {
      report(error, 'workshop');
      await giveBack(true); // the sandbox itself is removed by `tidy`
      if (tries++ > 1) throw error;
      continue;
    }
    // Nothing to cut: the look at the photo failed. The workshop is fine.
    await giveBack(false);
    await job;
  }
}

async function cut(door: Door, job: CutJob): Promise<CutResult> {
  const res = await fetch(`${door.url}/cut`, {
    method: 'POST',
    headers: { ...door.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(job),
    signal: after(CUT),
  });
  if (!res.ok) throw new Error(`the cutter says ${res.status}`);
  return (await res.json()) as CutResult;
}

/** Somebody has opened the camera page: in ten seconds they will want scissors. */
export const warm = internalAction({
  args: {},
  handler: async (ctx) => {
    if (!snapshot() || !process.env.DAYTONA_API_KEY) return;
    const got: Claim = await ctx.runMutation(internal.workshops.claim, { warming: true, snapshot: snapshot() });
    if (!got) return;
    let broken = false;
    try {
      await ready(ctx, got.workshop, got.sandbox);
    } catch (error) {
      broken = true;
      report(error, 'warming the workshop');
    }
    await ctx.runMutation(internal.workshops.release, { workshop: got.workshop, broken });
    await posted();
  },
});

export const known = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db.query('workshops').take(20)).map(({ _id, sandbox, snapshot, takenUntil }) => ({ _id, sandbox, snapshot, takenUntil })),
});

/** Once an hour: sandboxes that nobody knows any more and workshops of an older snapshot. */
export const tidy = internalAction({
  args: {},
  handler: async (ctx) => {
    if (!process.env.DAYTONA_API_KEY) return;
    const rows = await ctx.runQuery(internal.workshops.known, {});
    const mine = new Set<string>();
    for (const row of rows) {
      if (row.takenUntil > Date.now()) return; // somebody is at work; the next hour will do
      if (row.snapshot !== snapshot()) await ctx.runMutation(internal.workshops.release, { workshop: row._id, broken: true });
      else if (row.sandbox) mine.add(row.sandbox);
    }
    for (const box of await api().list(LABEL)) if (!mine.has(box.id)) await api().remove(box.id).catch((e) => report(e, 'tidying up'));
    await posted();
  },
});
