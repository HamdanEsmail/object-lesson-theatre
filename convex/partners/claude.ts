import Anthropic from '@anthropic-ai/sdk';
import { type Ask, WriterError, requestOf } from '../../writer';
import { type Usage, costOf } from '../lib/money';
import type { Call } from '../lib/calls';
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
  const calls: Call[] = [];
  for (let tries = 1; ; tries++) {
    const from = Date.now();
    let message: Anthropic.Message | null = null;
    try {
      message = await client().messages.create(requestOf(ask), { timeout: patience(ask.name) });
      if (micros !== null) micros += costOf(ask.model, message.usage);
      const value = ask.read(finished(ask.name, message));
      calls.push(callOf(ask, from, message));
      return { value, micros, calls };
    } catch (error) {
      calls.push(callOf(ask, from, message, { error }));
      // With an error status nothing was written, so nothing is paid. Without any answer nobody knows.
      if (error instanceof Anthropic.APIConnectionError) micros = null;
      if (tries >= mostTries(error)) throw new Costly(messageOf(error), micros, calls);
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
  let message: Answer | null = null;
  let first: number | undefined;
  const from = Date.now();
  const clock = new AbortController();
  const timer = setTimeout(() => clock.abort(), patience(ask.name));
  const abort = () => clock.abort();
  stop.addEventListener('abort', abort);
  try {
    const events = await client().messages.create({ ...requestOf(ask), stream: true }, { signal: clock.signal, timeout: patience(ask.name) });
    for await (const event of events) {
      if (event.type === 'message_start') message = { ...event.message };
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        first ??= Date.now();
        text += event.delta.text;
        onText(event.delta.text);
      }
      if (event.type === 'message_delta' && message) {
        const { output_tokens, output_tokens_details } = event.usage;
        message = { ...message, stop_reason: event.delta.stop_reason, usage: { ...message.usage, output_tokens, output_tokens_details } };
      }
      if (stop.aborted) break;
    }
    const end = message?.stop_reason ?? null;
    return { value: { text, whole: end === 'end_turn' }, micros: message && end ? costOf(ask.model, message.usage) : null, calls: [callOf(ask, from, message, { first })] };
  } catch (error) {
    const calls = [callOf(ask, from, message, { first, ...(!stop.aborted && { error }) })];
    if (!text) throw new Costly(messageOf(error), error instanceof Anthropic.APIError && error.status ? 0 : null, calls);
    return { value: { text, whole: false }, micros: null, calls };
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

type Answer = { id: string; model: string; stop_reason: string | null; usage: Usage };

/** What is remembered of one request, for the trace. */
function callOf(ask: Ask<unknown>, from: number, answer: Answer | null, { first, error }: { first?: number; error?: unknown } = {}): Call {
  const { usage, stop_reason: stop } = answer ?? {}, thought = usage?.output_tokens_details?.thinking_tokens;
  return {
    model: ask.model, effort: ask.effort, most: ask.maxTokens, from, to: Date.now(),
    ...(answer && { by: answer.model, id: answer.id }), ...(first && { first }), ...(stop && { stop }),
    ...(usage && {
      // Only the end of an answer says how long it was.
      tokens: { in: usage.input_tokens, read: usage.cache_read_input_tokens ?? 0, written: usage.cache_creation_input_tokens ?? 0, ...(stop && { out: usage.output_tokens, ...(thought !== undefined && { thought }) }) },
      ...(stop && { micros: costOf(ask.model, usage) }),
    }),
    ...(error !== undefined && { failed: kindOf(error) }),
  };
}

/** The kind of a failure. Only sentences that this app has written itself are repeated. */
function kindOf(error: unknown): string {
  if (error instanceof WriterError) return error.message;
  if (error instanceof Anthropic.APIError && error.status) return `HTTP ${error.status}`;
  return error instanceof Error ? error.constructor.name : 'Error';
}
