import { ConvexError, v } from 'convex/values';
import { CAN_ACT, type PhotoView } from '../shared/types';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { type MutationCtx, type QueryCtx, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { photoIsReady } from './lib/advance';
import { checkDevice, countTraffic, doors, slowDown } from './lib/limits';
import { closeAll, stepView, stepsOf } from './lib/steps';
import { DAY, SECOND } from './lib/time';
import { photoProblem, thing } from './schema';

const MOST_BYTES = 3_000_000;
const PATIENCE = 60 * SECOND;

export const uploadUrl = mutation({
  args: { device: v.string() },
  handler: async (ctx, { device }): Promise<string> => {
    await mayUpload(ctx, checkDevice(device));
    await slowDown(ctx, 'upload', device);
    await slowDown(ctx, 'uploadsOfAll');
    await slowDown(ctx, 'uploadsADay');
    return ctx.storage.generateUploadUrl();
  },
});

async function mayUpload(ctx: MutationCtx, device: string) {
  const { no } = await doors(ctx, device);
  if (no) throw new ConvexError(no.say);
}

export const start = mutation({
  args: { device: v.string(), file: v.id('_storage'), width: v.number(), height: v.number() },
  handler: async (ctx, { device, file, width, height }): Promise<Id<'photos'>> => {
    await mayUpload(ctx, checkDevice(device));
    const about = await ctx.db.system.get(file);
    const taken = await ctx.db.query('photos').withIndex('by_file', (q) => q.eq('file', file)).first();
    if (!about || taken) throw new ConvexError('The photo did not arrive. Please try again.');
    if (about.size > MOST_BYTES) {
      throw new ConvexError('This photo is too large. Please take another one.');
    }
    const now = Date.now();
    const photo = await ctx.db.insert('photos', {
      device, file, width, height, status: 'cutting', place: '', things: [], dropped: [], createdAt: now, expiresAt: now + DAY,
    });
    await countTraffic(ctx, about.size);
    await ctx.scheduler.runAfter(0, internal.chain.photo.run, { photo });
    await ctx.scheduler.runAfter(PATIENCE, internal.photos.giveUp, { photo, problem: 'closed', why: 'it took too long' });
    return photo;
  },
});

export const view = query({
  args: { photoId: v.string() },
  handler: async (ctx, { photoId }): Promise<PhotoView | null> => {
    const id = ctx.db.normalizeId('photos', photoId);
    const photo = id && (await ctx.db.get(id));
    return photo ? photoView(ctx, photo) : null;
  },
});

/** `cast`: the things as they were when a writer started; one that was taken out later still plays in that show. */
export async function photoView(ctx: QueryCtx, photo: Doc<'photos'>, cast?: string[]): Promise<PhotoView> {
  const [photoUrl, emptyUrl, steps] = await Promise.all([
    ctx.storage.getUrl(photo.file),
    photo.empty ? ctx.storage.getUrl(photo.empty) : (photo.emptyPath ?? null),
    stepsOf(ctx, { photo: photo._id }),
  ]);
  return {
    id: photo._id, status: photo.status, ...(photo.problem && { problem: photo.problem }),
    photoUrl, emptyUrl, width: photo.width, height: photo.height,
    things: photo.things.filter((t) => (cast ? cast.includes(t.id) || t.quality < CAN_ACT : !photo.dropped.includes(t.id))),
    steps: steps.map(stepView),
  };
}

export const drop = mutation({
  args: { device: v.string(), photoId: v.id('photos'), thing: v.string() },
  handler: async (ctx, a): Promise<null> => {
    const photo = await ctx.db.get(a.photoId);
    if (!photo || photo.device !== a.device || !photo.things.some((t) => t.id === a.thing) || photo.dropped.includes(a.thing)) return null;
    await ctx.db.patch(photo._id, { dropped: [...photo.dropped, a.thing] });
    return null;
  },
});

// ---------------------------------------------------------------- for the action that does the work

export const row = internalQuery({ args: { photo: v.id('photos') }, handler: (ctx, { photo }) => ctx.db.get(photo) });

export const cut = internalMutation({
  args: {
    photo: v.id('photos'), things: v.array(thing), place: v.string(), width: v.number(), height: v.number(),
    empty: v.optional(v.id('_storage')), emptyPath: v.optional(v.string()), bytes: v.number(),
  },
  handler: async (ctx, { photo, bytes, ...done }) => {
    const row = await ctx.db.get(photo);
    if (row?.status !== 'cutting') {
      if (done.empty) await ctx.storage.delete(done.empty);
      return;
    }
    await ctx.db.patch(photo, { ...done, status: 'ready' });
    await countTraffic(ctx, bytes);
    await photoIsReady(ctx, photo);
  },
});

/** What a stranger took each cut-out for. A film that is already being written goes on without it. */
export const recognised = internalMutation({
  args: { photo: v.id('photos'), alone: v.array(v.object({ id: v.string(), sees: v.string() })) },
  handler: async (ctx, { photo, alone }) => {
    const row = await ctx.db.get(photo);
    if (!row) return;
    const sees = new Map(alone.map((a) => [a.id, a.sees]));
    await ctx.db.patch(photo, { things: row.things.map((t) => (sees.has(t.id) ? { ...t, alone: sees.get(t.id)! } : t)) });
  },
});

export const giveUp = internalMutation({
  args: { photo: v.id('photos'), problem: photoProblem, why: v.string() },
  handler: async (ctx, { photo, problem, why }) => {
    const row = await ctx.db.get(photo);
    if (row?.status !== 'cutting') return;
    await ctx.db.patch(photo, { status: 'failed', problem });
    await closeAll(ctx, { photo }, why);
    await photoIsReady(ctx, photo);
  },
});
