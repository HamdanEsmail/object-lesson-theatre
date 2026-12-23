import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Ask, WriterError } from '../../writer';
import { VOICES } from '../../shared/words';
import { costOf } from '../lib/money';
import { Costly } from '../lib/steps';
import { askClaude, streamClaude } from './claude';
import { search } from './firecrawl';
import { VOICE_IDS, hear, narratorOf, speak } from './voices';

const KEY = 'a-very-secret-key';
const ask: Ask<string> = {
  name: 'gate', model: 'claude-opus-5-6', effort: 'low', maxTokens: 100, system: 'You are a door.', user: [{ type: 'text', text: 'Knock.' }],
  read: (text) => {
    if (text === 'bad') throw new WriterError('gate', 'of no use');
    return text;
  },
};
const usage = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const says = (text: string, stop_reason = 'end_turn') =>
  Response.json({ id: 'm', type: 'message', role: 'assistant', model: ask.model, content: [{ type: 'text', text }], stop_reason, stop_sequence: null, usage });
const busy = () => Response.json({ type: 'error', error: { type: 'overloaded_error', message: 'busy' } }, { status: 529, headers: { 'retry-after': '0.01' } });
const ONE = 1000 * 4 + 100 * 20; // one answer, in millionths of a dollar

/** Answers one call after the other and keeps what was asked. */
function answers(...list: (() => Response)[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    return (list[calls.length - 1] ?? list.at(-1)!)();
  });
  return calls;
}

beforeEach(() => {
  for (const name of ['ANTHROPIC_API_KEY', 'FIRECRAWL_API_KEY', 'ASSEMBLYAI_API_KEY']) vi.stubEnv(name, KEY);
  vi.stubEnv('REHEARSAL_URL', undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Claude', () => {
  test('answers, and says what it cost', async () => {
    const calls = answers(() => says('come in'));
    expect(await askClaude(ask)).toEqual({ value: 'come in', micros: ONE });
    expect(calls[0]!.url).toBe('https://api.anthropic.com/v1/messages');
  });

  test('gets a second try after an answer of no use, and both are paid', async () => {
    answers(() => says('bad'), () => says('good'));
    expect(await askClaude(ask)).toEqual({ value: 'good', micros: 2 * ONE });
  });

  test.each(['refusal', 'max_tokens', 'schema_enforcement_failed'])('does not take an answer that ended with %s', async (reason) => {
    const calls = answers(() => says('half an ans', reason));
    await expect(askClaude(ask)).rejects.toMatchObject({ name: 'Costly', micros: 2 * ONE });
    expect(calls).toHaveLength(2);
  });

  test('gets a third try when it is busy, which costs nothing', async () => {
    const calls = answers(busy, busy, () => says('good'));
    expect(await askClaude(ask)).toEqual({ value: 'good', micros: ONE });
    expect(calls).toHaveLength(3);
  });

  test('is not asked again what was wrong the first time, and no error shows the key', async () => {
    const calls = answers(() => Response.json({ type: 'error', error: { type: 'authentication_error', message: `bad key` } }, { status: 401 }));
    const error = await askClaude(ask).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Costly);
    expect(String(error)).not.toContain(KEY);
    expect(calls).toHaveLength(1);
  });

  const stream = (...events: [string, object][]) => () =>
    new Response(events.map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  const start: [string, object] = ['message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: ask.model, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } } }];
  const words = (text: string): [string, object] => ['content_block_delta', { index: 0, delta: { type: 'text_delta', text } }];

  test('writes word by word', async () => {
    const heard: string[] = [];
    answers(stream(start, words('TITLE: '), words('Soup'), ['message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 100 } }], ['message_stop', {}]));
    const { value, micros } = await streamClaude(ask, (t) => heard.push(t), new AbortController().signal);
    expect(value).toEqual({ text: 'TITLE: Soup', whole: true });
    expect(heard).toEqual(['TITLE: ', 'Soup']);
    expect(micros).toBe(ONE);
  });

  test('a text that breaks off is kept, but known to be unfinished', async () => {
    answers(stream(start, words('TITLE: So')));
    expect((await streamClaude(ask, () => {}, new AbortController().signal)).value).toEqual({ text: 'TITLE: So', whole: false });
  });

  test('a cached text costs a fraction', () => {
    expect(costOf('claude-opus-5-6', { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 10_000 })).toBe(2000);
  });
});

describe('Firecrawl', () => {
  const wish = { query: 'why', limit: 10, excludeDomains: [], safe: true, timeout: 1 };
  const all = { choose: (found: { url: string }[]) => found.map((f) => f.url), enough: () => false };
  const list = (...urls: string[]) => () => Response.json({ success: true, data: { web: [...urls.map((url) => ({ url, title: 'T', description: 'about it' })), null] } });
  const page = (markdown: string, statusCode = 200) => () => Response.json({ success: true, data: { markdown, metadata: { title: 'A', statusCode } } });
  const said = (call: { init: RequestInit }) => JSON.parse(String(call.init.body));

  test('finds, then reads at most five pages, and leaves out what is not there', async () => {
    const calls = answers(list('https://a.edu', 'https://b.edu', 'https://c.edu', 'https://d.edu', 'https://e.edu', 'https://f.edu'), page('text'), page('gone', 404), page('more'));
    expect(await search(wish, all)).toEqual(['a', 'c', 'd', 'e'].map((h, i) => ({ url: `https://${h}.edu`, title: 'A', markdown: i ? 'more' : 'text' })));
    expect(calls.map((c) => c.url.split('/').at(-1))).toEqual(['search', 'scrape', 'scrape', 'scrape', 'scrape', 'scrape']);
    expect(said(calls[0]!)).toEqual(wish);
    expect(said(calls[1]!)).toMatchObject({ url: 'https://a.edu', onlyMainContent: true });
  });
  test('does not wait for a slow page when it has read enough', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (_: string, { body }: RequestInit) => {
      const { url } = JSON.parse(String(body)) as { url?: string };
      calls.push(url ?? 'list');
      return !url ? list('https://a.edu', 'https://slow.edu')() : url.includes('slow') ? new Promise(() => {}) : page('text')();
    });
    expect(await search(wish, { ...all, enough: (pages) => pages.length === 1 })).toHaveLength(1);
    expect(calls).toHaveLength(3);
  });
  test('when too many pages were read in a minute, one search brings the texts along', async () => {
    const calls = answers(list('https://a.edu'), () => new Response('', { status: 429 }), () => Response.json({ data: { web: [{ url: 'https://a.edu', title: 'T', markdown: 'text' }, { url: 'https://b.edu' }] } }));
    expect(await search(wish, all)).toEqual([{ url: 'https://a.edu', title: 'T', markdown: 'text' }]);
    expect(said(calls[2]!)).toMatchObject({ limit: 5, scrapeOptions: { onlyMainContent: true } });
  });
  test('is asked twice, then the step has failed', async () => {
    const calls = answers(() => new Response('', { status: 500 }));
    await expect(search(wish, all)).rejects.toThrow('Firecrawl says 500');
    expect(calls).toHaveLength(2);
  });
});

describe('AssemblyAI', () => {
  test('speaks a line and says how long it is', async () => {
    const calls = answers(() => new Response(new ArrayBuffer(8000), { headers: { 'X-TTS-Audio-Duration-Ms': '1234' } }));
    expect(await speak('Always close to boiling.', 'noir')).toMatchObject({ seconds: 1.23 });
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ text: 'Always close to boiling.', voice_id: VOICE_IDS.noir, encoding: 'mp3', language: 'english' });
  });
  const tooMany = () => new Response('', { status: 429, headers: { 'Retry-After': '1' } });
  test('waits as long as it is told to when there was too much to say, but not longer than the audience can', async () => {
    const calls = answers(tooMany, () => new Response(new ArrayBuffer(8000), { headers: { 'X-TTS-Audio-Duration-Ms': '1000' } }));
    expect(await speak('Hm.', 'noir')).toMatchObject({ seconds: 1 });
    expect(calls).toHaveLength(2);
    answers(tooMany);
    await expect(speak('Hm.', 'noir', Date.now() + 500)).rejects.toThrow('too much for one minute');
  });
  test('hears a question', async () => {
    const calls = answers(() => Response.json({ text: ' Why is the sky blue? ' }));
    expect(await hear(new ArrayBuffer(10), 'audio/mp4')).toBe('Why is the sky blue?');
    expect(((calls[0]!.init.body as FormData).get('audio') as Blob).type).toBe('audio/mp4');
  });
  test('every part has a voice of its own, and the narrator takes one that is free', () => {
    expect(new Set(Object.values(VOICE_IDS)).size).toBe(Object.keys(VOICES).length);
    expect(narratorOf('soap', [])).toBe('velvet');
    expect(narratorOf('detective', ['velvet', 'rust'])).toBe('hush');
  });
});
