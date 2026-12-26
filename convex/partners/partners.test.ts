import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Ask, WriterError } from '../../writer';
import { VOICES } from '../../shared/words';
import { costOf } from '../lib/money';
import { Costly } from '../lib/steps';
import { askClaude, streamClaude } from './claude';
import { crewFor } from '.';
import { firecrawl as librarian } from './firecrawl';
import { search } from './search';
import { tinyfish } from './tinyfish';
import { articles, encyclopedia } from './wikipedia';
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
    expect(await askClaude(ask)).toMatchObject({ value: 'come in', micros: ONE });
    expect(calls[0]!.url).toBe('https://api.anthropic.com/v1/messages');
  });

  test('gets a second try after an answer of no use, and both are paid', async () => {
    answers(() => says('bad'), () => says('good'));
    const { calls, ...paid } = await askClaude(ask);
    expect(paid).toEqual({ value: 'good', micros: 2 * ONE });
    // Both are remembered, the useless one with its reason.
    const same = { model: ask.model, by: ask.model, id: 'm', effort: 'low', most: 100, stop: 'end_turn', micros: ONE, tokens: { in: 1000, read: 0, written: 0, out: 100 } };
    expect(calls).toEqual([{ ...same, failed: 'gate: of no use' }, same].map((c) => ({ ...c, from: expect.any(Number), to: expect.any(Number) })));
  });

  test.each(['refusal', 'max_tokens', 'schema_enforcement_failed'])('does not take an answer that ended with %s', async (reason) => {
    const calls = answers(() => says('half an ans', reason));
    await expect(askClaude(ask)).rejects.toMatchObject({ name: 'Costly', micros: 2 * ONE });
    expect(calls).toHaveLength(2);
  });

  test('gets a third try when it is busy, which costs nothing', async () => {
    const calls = answers(busy, busy, () => says('good'));
    const good = await askClaude(ask);
    expect(good).toMatchObject({ value: 'good', micros: ONE });
    expect(good.calls!.map((c) => [c.failed, c.micros])).toEqual([['HTTP 529', undefined], ['HTTP 529', undefined], [undefined, ONE]]);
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
    answers(stream(start, words('TITLE: '), words('Soup'), ['message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 100, output_tokens_details: { thinking_tokens: 80 } } }], ['message_stop', {}]));
    const { value, micros, calls } = await streamClaude(ask, (t) => heard.push(t), new AbortController().signal);
    expect(value).toEqual({ text: 'TITLE: Soup', whole: true });
    expect(heard).toEqual(['TITLE: ', 'Soup']);
    expect(micros).toBe(ONE);
    expect(calls).toMatchObject([{ first: expect.any(Number), stop: 'end_turn', tokens: { in: 1000, out: 100, thought: 80 }, micros: ONE }]);
  });

  test('a text that breaks off is kept, but known to be unfinished', async () => {
    answers(stream(start, words('TITLE: So')));
    const { value, micros, calls } = await streamClaude(ask, () => {}, new AbortController().signal);
    expect(value).toEqual({ text: 'TITLE: So', whole: false });
    // Nobody has said how long the answer was, so nobody claims to know what it cost.
    expect([micros, calls![0]!.micros, calls![0]!.tokens]).toEqual([null, undefined, { in: 1000, read: 0, written: 0 }]);
  });

  test('a text that we cut short ourselves is no failure', async () => {
    const enough = new AbortController();
    answers(stream(start, words('TITLE: The Nerve'), words(' Did It')));
    const { value, calls } = await streamClaude(ask, () => enough.abort(), enough.signal);
    expect(value).toEqual({ text: 'TITLE: The Nerve', whole: false });
    expect(calls![0]).not.toHaveProperty('failed');
  });

  test('a cached text costs a fraction', () => {
    expect(costOf('claude-opus-5-6', { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 10_000 })).toBe(2000);
    expect(costOf('claude-opus-5-6', { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 10_000, cache_creation: { ephemeral_1h_input_tokens: 9000 } })).toBe(5000 + 72_000);
  });
});

describe('Firecrawl', () => {
  const wish = (query: string) => ({ query, limit: 10, safe: true, timeout: 1 });
  const both = [wish('known'), wish('web')];
  const isGood = (url: string) => url.includes('.edu');
  const all = { choose: (found: { url: string }[], early: boolean) => found.map((f) => f.url).filter((url) => !early || isGood(url)), enough: () => false };
  const list = (...urls: string[]) => Response.json({ success: true, data: { web: [...urls.map((url) => ({ url, title: 'T', description: 'about it' })), null] } });
  const page = (markdown = 'text', statusCode = 200) => Response.json({ success: true, data: { markdown, metadata: { title: 'A', statusCode } } });
  const never = () => new Promise<Response>(() => {});
  /** Answers by the words of a search or the address of a page. */
  function firecrawl(answer: (what: string) => Response | Promise<Response>) {
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal('fetch', async (url: string, { body }: RequestInit) => {
      const said = JSON.parse(String(body)) as { query?: string; url?: string };
      calls.push({ url: url.split('/').at(-1)!, body: said });
      return answer(said.query ?? said.url!);
    });
    return calls;
  }
  const read = (calls: { url: string; body: Record<string, unknown> }[]) => calls.filter((c) => c.url === 'scrape').map((c) => c.body.url);

  test('takes both lists in turn, reads at most five pages, and another one for each that is not there', async () => {
    const lists: Record<string, Response> = { known: list('https://a.edu', 'https://b.edu', 'https://c.edu'), web: list('https://a.edu', 'https://d.com', 'https://e.com', 'https://f.com', 'https://g.com') };
    const calls = firecrawl((what) => lists[what] ?? (what === 'https://c.edu' ? page('gone', 404) : page()));
    const pages = await search(librarian, both, all);
    expect(pages[0]).toEqual({ url: 'https://a.edu', title: 'A', markdown: 'text', by: 'Firecrawl' });
    expect(pages.map((p) => p.url)).not.toContain('https://c.edu');
    expect(pages).toHaveLength(5);
    expect(read(calls)).toHaveLength(6);
    expect(calls[2]!.body).toMatchObject({ url: 'https://a.edu', onlyMainContent: true });
  });
  test('reads whom it can trust while the other search is still under way, and stops when it is enough', async () => {
    const calls = firecrawl((what) => (what === 'known' ? list('https://slow.edu', 'https://a.edu', 'https://shop.com') : what === 'web' || what.includes('slow') ? never() : page()));
    expect(await search(librarian, both, { ...all, enough: (pages) => pages.length === 1 })).toHaveLength(1);
    expect(read(calls)).toEqual(['https://slow.edu', 'https://a.edu']);
  });
  test('lives with one search that fails, but not with two', async () => {
    firecrawl((what) => (what === 'known' ? new Response('', { status: 500 }) : what === 'web' ? list('https://a.com') : page()));
    expect(await search(librarian, both, all)).toHaveLength(1);
    firecrawl(() => new Response('', { status: 500 }));
    await expect(search(librarian, both, all)).rejects.toThrow('Firecrawl says 500');
  });
  test('when too many pages were read in a minute it stops and brings those it has', async () => {
    const calls = firecrawl((what) => (what.startsWith('https') ? (what === 'https://a.edu' ? page() : new Response('', { status: 429 })) : list('https://a.edu', 'https://b.edu', 'https://c.edu')));
    expect((await search(librarian, both, all)).map((p) => p.url)).toEqual(['https://a.edu']);
    expect(read(calls)).toHaveLength(3);
  });
});

describe('TinyFish', () => {
  const steps = 'Blowing on a candle cools the wax gas, because the air takes its heat away.\n\n'.repeat(12);
  /** Firecrawl has no time, TinyFish has two pages, the encyclopedia is not asked. */
  function town(results = [{ url: 'https://a.edu/candle', title: 'Candle', snippet: 'Blowing out a candle' }, { url: 'https://b.edu/candle', title: 'Candle', snippet: 'Blowing out a candle' }], firecrawl = async () => new Response('', { status: 429 })) {
    const asked: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (to: string, init: RequestInit = {}) => {
      asked.push({ url: to, init });
      if (to.includes('firecrawl')) return firecrawl();
      if (to.includes('api.search.tinyfish')) return Response.json({ results });
      if (to.includes('api.fetch.tinyfish')) return Response.json({ results: [{ url: 'x', title: 'Candle', text: steps }], errors: [] });
      return Response.json({ query: { search: [] } });
    });
    return asked;
  }
  const wish = { query: 'why does blowing put out a candle', limit: 10, safe: true, timeout: 1, includeDomains: ['a.edu', 'b.edu'] };
  const about = 'Why does blowing put out a candle? why does blowing put out a candle';

  test('steps in when Firecrawl has no time, and the encyclopedia may sleep', async () => {
    vi.stubEnv('TINYFISH_API_KEY', KEY);
    const asked = town();
    const pages = await crewFor({} as never).search([wish], about, []);
    expect(pages.map((p) => p.url)).toEqual(['https://a.edu/candle', 'https://b.edu/candle']);
    expect(asked.some((a) => a.url.includes('wikipedia'))).toBe(false);
    const first = asked.find((a) => a.url.includes('tinyfish'))!;
    expect(new URL(first.url).searchParams.get('include_domains')).toBe('a.edu,b.edu');
    expect(new Headers(first.init.headers).get('X-API-Key')).toBe(KEY);
  });
  test('starts beside a Firecrawl that is slow, and whoever has enough first ends the search', async () => {
    vi.stubEnv('TINYFISH_API_KEY', KEY);
    vi.useFakeTimers();
    try {
      const asked = town(undefined, () => new Promise(() => {}));
      const pages = crewFor({} as never).search([wish], about, []);
      await vi.advanceTimersByTimeAsync(3500);
      expect(asked.some((a) => a.url.includes('tinyfish'))).toBe(false);
      await vi.advanceTimersByTimeAsync(1000);
      expect((await pages).map((p) => p.url)).toEqual(['https://a.edu/candle', 'https://b.edu/candle']);
      expect(asked.some((a) => a.url.includes('wikipedia'))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  test('is not asked without a key', async () => {
    vi.stubEnv('TINYFISH_API_KEY', undefined);
    const asked = town();
    await crewFor({} as never).search([wish], about, []);
    expect(asked.some((a) => a.url.includes('tinyfish'))).toBe(false);
    expect(asked.some((a) => a.url.includes('wikipedia'))).toBe(true);
  });
  test('for a piece of an answer the encyclopedia is not searched by its words: it brought a singer for a jelly', async () => {
    const asked = town([]);
    expect(await crewFor({} as never).search([wish], about, [], true)).toEqual([]);
    expect(asked.some((a) => a.url.includes('wikipedia'))).toBe(false);
  });
  test('has nothing to read where the page did not come', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ results: [], errors: [{ url: 'https://a.edu', error: 'timeout' }] }));
    expect(await tinyfish.read('https://a.edu', new AbortController().signal)).toBeNull();
  });
});

describe('Wikipedia', () => {
  function wikipedia(articles: Record<string, string>, finds: (words: string) => string[]) {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      const q = new URL(url).searchParams, words = q.get('srsearch'), title = q.get('titles') ?? '';
      if (words === null) return Response.json({ query: { pages: [{ title, ...(articles[title] && { extract: articles[title] }) }] } });
      asked.push(words);
      return Response.json({ query: { search: finds(words).map((t) => ({ title: t })) } });
    });
    return asked;
  }
  test('brings the best articles of all searches, with a gap between their paragraphs', async () => {
    wikipedia({ 'Leap year': 'One.\nTwo.', Calendar: 'Three.' }, (w) => (w === 'a' ? ['Leap year', 'Gone'] : ['Leap year', 'Calendar']));
    expect(await encyclopedia(['a', 'b'])).toEqual([
      { url: 'https://en.wikipedia.org/wiki/Leap_year', title: 'Leap year', markdown: 'One.\n\nTwo.', by: 'Wikipedia' }, { url: 'https://en.wikipedia.org/wiki/Calendar', title: 'Calendar', markdown: 'Three.', by: 'Wikipedia' },
    ]);
  });
  test('brings articles by their titles without looking for them', async () => {
    const asked = wikipedia({ Brittleness: 'It snaps.', Polymer: 'Long chains.' }, () => []);
    expect((await articles(['Brittleness', 'Nowhere', 'Polymer'])).map((p) => p.markdown)).toEqual(['It snaps.', 'Long chains.']);
    expect(asked).toEqual([]);
  });
  test('no article has all the words of a long question, so any of them will do', async () => {
    const asked = wikipedia({ Candle: 'Wax.' }, (w) => (w.includes(' OR ') ? ['Candle'] : []));
    expect(await encyclopedia(['why is a candle hot'])).toHaveLength(1);
    expect(asked).toEqual(['why is a candle hot', 'why OR candle OR hot']);
  });
  test('waits and asks again when it was too much at once', async () => {
    const found = () => Response.json({ query: { search: [{ title: 'Wax' }, { title: 'Wick' }] } });
    const page = () => Response.json({ query: { pages: [{ title: 'Wax', extract: 'It melts.' }] } });
    const calls = answers(() => new Response('', { status: 429, headers: { 'Retry-After': '0.01' } }), found, page);
    expect((await encyclopedia(['wax']))[0]).toMatchObject({ title: 'Wax', markdown: 'It melts.' });
    expect(calls).toHaveLength(4);
  });
  test('gives what it has when the next article does not come', async () => {
    answers(() => Response.json({ query: { search: [{ title: 'Wax' }, { title: 'Wick' }] } }), () => Response.json({ query: { pages: [{ title: 'Wax', extract: 'It melts.' }] } }), () => new Response('', { status: 404 }));
    expect(await encyclopedia(['wax'])).toHaveLength(1);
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
