import { v } from 'convex/values';
import type { HouseView } from '../shared/types';
import { internal } from './_generated/api';
import { mutation, query } from './_generated/server';
import { addToHouse, checkDevice, doors, isGuest, limiter, slowDown } from './lib/limits';

export const status = query({
  args: { device: v.string() },
  handler: async (ctx, { device }): Promise<HouseView> => {
    const { no, left } = await doors(ctx, device);
    return { open: !no, say: no?.say ?? null, left };
  },
});

/** Somebody has opened the camera page. */
export const warm = mutation({
  args: { device: v.string() },
  handler: async (ctx, { device }): Promise<null> => {
    if (process.env.PARTNERS === 'fake' || (await doors(ctx, checkDevice(device))).no) return null;
    const mine = await limiter.limit(ctx, 'warm', { key: device });
    if (mine.ok && (await limiter.limit(ctx, 'warmOfAll')).ok) await ctx.scheduler.runAfter(0, internal.workshops.warm, {});
    return null;
  },
});

/** Before the opening only those come in who know the code. They have no daily limit. */
export const door = mutation({
  args: { device: v.string(), code: v.string() },
  handler: async (ctx, { device, code }): Promise<boolean> => {
    await slowDown(ctx, 'door');
    if (!process.env.DOOR || code.trim().toLowerCase() !== process.env.DOOR.toLowerCase()) return false;
    if (!(await isGuest(ctx, checkDevice(device)))) await addToHouse(ctx, `guest:${device}`, 1);
    return true;
  },
});
