import { v } from 'convex/values';
import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { type MutationCtx, internalMutation, mutation } from './_generated/server';
import { byCode } from './lib/codes';
import { OLD_DAYS } from './lib/limits';
import { removeVotes } from './rooms';
import { DAY, HOUR, MINUTE, dayOf } from './lib/time';

/** A show has up to a hundred files and rows, so only a few go at a time. */
const AT_ONCE = 8, ROOMS_AT_ONCE = 20;

/** Once an hour: photos and shows that are older than a day and were not kept, with everything that belongs to them. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const now = Date.now();
    const shows = await ctx.db.query('shows').withIndex('by_expiry', (q) => q.lt('expiresAt', now)).take(AT_ONCE);
    for (const show of shows) await removeShow(ctx, show);
    const photos = await ctx.db.query('photos').withIndex('by_expiry', (q) => q.lt('expiresAt', now)).take(AT_ONCE);
    for (const photo of photos) await removePhoto(ctx, photo);
    const rooms = await ctx.db.query('rooms').withIndex('by_expiry', (q) => q.lt('expiresAt', now)).take(ROOMS_AT_ONCE);
    for (const room of rooms) {
      await removeVotes(ctx, room._id);
      await ctx.db.delete(room._id);
    }
    if (shows.length === AT_ONCE || photos.length === AT_ONCE || rooms.length === ROOMS_AT_ONCE) return void (await ctx.scheduler.runAfter(0, internal.cleaning.sweep, {}));
    const old = await ctx.db.query('days').withIndex('by_day', (q) => q.lt('day', dayOf(now - OLD_DAYS))).take(100);
    for (const row of old) await ctx.db.delete(row._id);
  },
});

/** At once, for whoever asks for it: the show, its photo, and every other show that was made from this photo. */
export const forget = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }): Promise<number> => {
    const show = await byCode(ctx, code);
    return show ? await removeTable(ctx, show) : 0;
  },
});

/** The same for the family itself, from the phone that asked. While a show is still being made there is nothing to press. */
export const forgetMine = mutation({
  args: { device: v.string(), code: v.string() },
  handler: async (ctx, { device, code }): Promise<boolean> => {
    const show = await byCode(ctx, code);
    if (!show || show.device !== device || show.status === 'reading' || show.status === 'writing') return false;
    return (await removeTable(ctx, show)) > 0;
  },
});

/** A photo that nobody asked anything about: the visitor has taken a better one. */
export const forgetPhoto = mutation({
  args: { device: v.string(), photoId: v.string() },
  handler: async (ctx, { device, photoId }): Promise<boolean> => {
    const id = ctx.db.normalizeId('photos', photoId), photo = id && (await ctx.db.get(id));
    if (!photo || photo.device !== device) return false;
    if (await ctx.db.query('shows').withIndex('by_photo', (q) => q.eq('photo', photo._id)).first()) return false;
    await removePhoto(ctx, photo);
    return true;
  },
});

async function removeTable(ctx: MutationCtx, show: Doc<'shows'>): Promise<number> {
  const photo = show.photo && (await ctx.db.get(show.photo));
  const shows = photo ? await ctx.db.query('shows').withIndex('by_photo', (q) => q.eq('photo', photo._id)).collect() : [show];
  for (const s of shows) await removeShow(ctx, s);
  if (photo) await removePhoto(ctx, photo);
  return shows.length;
}

async function removeShow(ctx: MutationCtx, show: Doc<'shows'>) {
  for (const scene of await ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', show._id)).collect()) {
    for (const { file } of scene.clips) await ctx.storage.delete(file);
    await ctx.db.delete(scene._id);
  }
  await removeVotes(ctx, show._id);
  for (const table of ['steps', 'drafts'] as const) {
    for (const row of await ctx.db.query(table).withIndex('by_show', (q) => q.eq('show', show._id)).collect()) await ctx.db.delete(row._id);
  }
  await ctx.db.delete(show._id);
}

async function removePhoto(ctx: MutationCtx, photo: Doc<'photos'>) {
  await ctx.storage.delete(photo.file);
  if (photo.empty) await ctx.storage.delete(photo.empty);
  for (const row of await ctx.db.query('steps').withIndex('by_photo', (q) => q.eq('photo', photo._id)).collect()) await ctx.db.delete(row._id);
  await ctx.db.delete(photo._id);
}

/**
 * Pictures that were uploaded and never used, for example because the page was closed, and voices of scenes that never
 * went on stage. Looks once at every file, a day after it came, so that kept files are not read again and again.
 */
export const strays = internalMutation({
  args: { from: v.optional(v.number()) },
  handler: async (ctx, { from }): Promise<void> => {
    const until = Date.now() - DAY - HOUR;
    const files = await ctx.db.system.query('_storage').withIndex('by_creation_time', (q) => q.gt('_creationTime', from ?? until - 2 * HOUR).lt('_creationTime', until)).take(100);
    if (!files.length) return;
    // A scene is written down a moment after its last voice was stored.
    const scenes = await ctx.db.query('scenes').withIndex('by_creation_time', (q) => q.gt('_creationTime', files[0]!._creationTime).lt('_creationTime', files.at(-1)!._creationTime + 5 * MINUTE)).collect();
    const heard = new Set(scenes.flatMap((s) => s.clips.map((c) => c.file)));
    for (const file of files) {
      const used =
        heard.has(file._id) ||
        (await ctx.db.query('photos').withIndex('by_file', (q) => q.eq('file', file._id)).first()) ||
        (await ctx.db.query('photos').withIndex('by_empty', (q) => q.eq('empty', file._id)).first());
      if (!used) await ctx.storage.delete(file._id);
    }
    if (files.length === 100) await ctx.scheduler.runAfter(0, internal.cleaning.strays, { from: files.at(-1)!._creationTime });
  },
});
