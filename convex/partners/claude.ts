import Anthropic from '@anthropic-ai/sdk';
import { type Ask, WriterError, requestOf } from '../../writer';
import { type Usage, costOf } from '../lib/money';
import { messageOf } from '../lib/report';
import { Costly, type Paid } from '../lib/steps';
import { sleep } from '../lib/time';
import { address } from './address';

/** A busy service gets one more chance than an answer that is of no use. */
const TRIES = { busy: 3, bad: 2 };
/** Seconds a visitor is made to wait at most, for one try. */
const PATIENCE: Record<string, number> = { look: 25, gate: 8, grumble: 15, sheet: 50, script: 160, check: 30, draw: 25 };
const patience = (ask: string) => (PATIENCE[ask] ?? 30) * 1000;

const client = () =>
  new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY ?? '',
    baseURL: address('https://api.anthropic.com'),
    maxRetries: 0, // tries are counted here, together with what they cost
    logLevel: 'off', // else ANTHROPIC_LOG could make it log a visitor's words
  });

/** One answer. A second try when the first one failed or cannot be used. */
export async function askClaude<T>(ask: Ask<T>): Promise<Paid<T>> {
  let micros: number | null = 0;
  for (let tries = 1; ; tries++) {
    try {
      const message = await client().messages.create(requestOf(ask), { timeout: patience(ask.name) });
      if (micros !== null) micros += costOf(ask.model, message.usage);
      return { value: ask.read(finished(ask.name, message)), micros };
    } catch (error) {
      // With an error status nothing was written, so nothing is paid. Without any answer nobody knows.
      if (error instanceof Anthropic.APIConnectionError) micros = null;
      if (tries >= mostTries(error)) throw new Costly(messageOf(error), micros);
      await sleep(waitAfter(error, tries));
    }
  }
}

/**
 * The play, word by word. No second try in here: scenes of the first one may already be on stage. A text that stops in
 * the middle is no error either, its complete scenes are good.
 */
export async function streamClaude(ask: Ask<string>, onText: (text: string) => void, stop: AbortSignal): Promise<Paid<{ text: string; whole: boolean }>> {
  let text = '';
  let usage: Usage | null = null;
  const clock = new AbortController();
  const timer = setTimeout(() => clock.abort(), patience(ask.name));
  const abort = () => clock.abort();
  stop.addEventListener('abort', abort);
  try {
    const events = await client().messages.create({ ...requestOf(ask), stream: true }, { signal: clock.signal, timeout: patience(ask.name) });
    let end: string | null = null;
    for await (const event of events) {
      if (event.type === 'message_start') usage = { ...event.message.usage };
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        text += event.delta.text;
        onText(event.delta.text);
      }
      if (event.type === 'message_delta') {
        end = event.delta.stop_reason;
        if (usage) usage.output_tokens = event.usage.output_tokens;
      }
      if (stop.aborted) break;
    }
    if (end === null) return { value: { text, whole: false }, micros: null };
    return { value: { text, whole: end === 'end_turn' }, micros: usage && costOf(ask.model, usage) };
  } catch (error) {
    if (!text) throw new Costly(messageOf(error), error instanceof Anthropic.APIError && error.status ? 0 : null);
    return { value: { text, whole: false }, micros: null };
  } finally {
    clearTimeout(timer);
    stop.removeEventListener('abort', abort);
  }
}

/** The words of an answer that came to its natural end. A refusal or a cut-off answer is a failure like any other. */
function finished(ask: string, message: Anthropic.Message): string {
  if (message.stop_reason !== 'end_turn') throw new WriterError(ask, `stopped with ${message.stop_reason}`);
  return message.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('');
}

function mostTries(error: unknown): number {
  const status = error instanceof Anthropic.APIError ? error.status : undefined;
  if (!status) return TRIES.bad;
  return status === 429 || status >= 500 ? TRIES.busy : 1; // a request that is wrong stays wrong
}

function waitAfter(error: unknown, tries: number): number {
  if (!(error instanceof Anthropic.APIError)) return 0;
  const wanted = Number(error.headers?.get?.('retry-after'));
  return Math.min(Number.isFinite(wanted) && wanted > 0 ? wanted * 1000 : 700 * tries, 5000);
}
