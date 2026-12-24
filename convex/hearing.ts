import { ConvexError, v } from 'convex/values';
import { MOST_LETTERS } from '../writer';
import { internal } from './_generated/api';
import { action, internalMutation } from './_generated/server';
import { checkDevice, doors, slowDown } from './lib/limits';
import { posted, report } from './lib/report';
import { crewFor } from './partners';

const MOST_BYTES = 2_000_000;
/** What browsers record: Chrome and Firefox WebM or Ogg, Safari MP4. */
const TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac'];

/** A spoken question as text. The recording is not kept. An empty text: nothing was understood. */
export const listen = action({
  args: { device: v.string(), audio: v.bytes(), type: v.optional(v.string()) },
  handler: async (ctx, { device, audio, type }): Promise<string> => {
    await ctx.runMutation(internal.hearing.mayListen, { device });
    if (audio.byteLength > MOST_BYTES) throw new ConvexError('That was a long question. Please say it in one sentence.');
    const wanted = type?.split(';')[0]?.trim().toLowerCase() ?? '';
    try {
      return (await crewFor(ctx).hear(audio, TYPES.includes(wanted) ? wanted : typeOf(new Uint8Array(audio)))).slice(0, MOST_LETTERS);
    } catch (error) {
      report(error, 'listening');
      throw new ConvexError('I could not hear that. Please type your question.');
    } finally {
      await posted();
    }
  },
});

/** From the first bytes, when the browser did not say. */
function typeOf(bytes: Uint8Array): string {
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith('OggS')) return 'audio/ogg';
  if (head.slice(4, 8) === 'ftyp') return 'audio/mp4';
  if (head.startsWith('RIFF')) return 'audio/wav';
  return 'audio/webm';
}

export const mayListen = internalMutation({
  args: { device: v.string() },
  handler: async (ctx, { device }) => {
    const { no } = await doors(ctx, checkDevice(device));
    if (no) throw new ConvexError(no.say);
    await slowDown(ctx, 'listen', device);
    await slowDown(ctx, 'listenOfAll');
  },
});
