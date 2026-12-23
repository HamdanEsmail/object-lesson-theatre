import { v } from 'convex/values';
import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { type MutationCtx, internalMutation } from './_generated/server';
import { OLD_DAYS } from './lib/limits';
import { DAY, HOUR, dayOf } from './lib/time';

/** A show has up to a hundred files and rows, so only a few go at a time. */
const AT_ONCE = 8;

/** Once an hour: photos and shows that are older than a day and were not kept, with everything that belongs to them. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx): Promise<void> => {
    const now = Date.now();
    const shows = await ctx.db.query('shows').withIndex('by_expiry', (q) => q.lt('expiresAt', now)).take(AT_ONCE);
    for (const show of shows) await removeShow(ctx, show);
    const photos = await ctx.db.query('photos').withIndex('by_expiry', (q) => q.lt('expiresAt', now)).take(AT_ONCE);
    for (const photo of photos) await removePhoto(ctx, photo);
    if (shows.length === AT_ONCE || photos.length === AT_ONCE) return void (await ctx.scheduler.runAfter(0, internal.cleaning.sweep, {}));
    const old = await ctx.db.query('days').withIndex('by_day', (q) => q.lt('day', dayOf(now - OLD_DAYS))).take(100);
    for (const row of old) await ctx.db.delete(row._id);
  },
});

async function removeShow(ctx: MutationCtx, show: Doc<'shows'>) {
  for (const scene of await ctx.db.query('scenes').withIndex('by_show', (q) => q.eq('show', show._id)).collect()) {
    for (const { file } of scene.clips) await ctx.storage.delete(file);
    await ctx.db.delete(scene._id);
  }
  for (const table of ['steps', 'votes', 'drafts'] as const) {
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
 * Pictures that were uploaded and never used, for example because the page was closed. Looks once at every file, a day
 * after it came, so that kept files are not read again and again.
 */
export const strays = internalMutation({
  args: { from: v.optional(v.number()) },
  handler: async (ctx, { from }): Promise<void> => {
    const until = Date.now() - DAY - HOUR;
    const files = await ctx.db.system.query('_storage').withIndex('by_creation_time', (q) => q.gt('_creationTime', from ?? until - 2 * HOUR).lt('_creationTime', until)).take(100);
    for (const file of files) {
      if (file.contentType === 'audio/mpeg') continue; // a voice belongs to a scene and goes with its show
      const used =
        (await ctx.db.query('photos').withIndex('by_file', (q) => q.eq('file', file._id)).first()) ??
        (await ctx.db.query('photos').withIndex('by_empty', (q) => q.eq('empty', file._id)).first());
      if (!used) await ctx.storage.delete(file._id);
    }
    if (files.length === 100) await ctx.scheduler.runAfter(0, internal.cleaning.strays, { from: files.at(-1)!._creationTime });
  },
});
