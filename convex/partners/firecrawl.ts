import type { Found, RawPage, Search } from '../../writer';
import { retried, within } from '../lib/time';
import { address } from './address';

/** Credits are few: 2 for a list of up to ten addresses and 1 for every page that is read. */
const MOST_PAGES = 5;
/** Finding is quick. One slow page must not hold up a whole table, so reading has one clock for all of them. */
const PATIENCE = { find: 9_000, read: 11_000, both: 20_000 };
const WEEK = 7 * 24 * 3_600_000;

/** What decides which pages are read, and when we have read enough. Both know nothing about Firecrawl. */
export interface Reader {
  choose(found: Found[]): string[];
  enough(pages: RawPage[]): boolean;
}

/** Finds pages, then reads the best of them side by side and stops as soon as it is enough. */
export async function search(wish: Search, { choose, enough }: Reader): Promise<RawPage[]> {
  const found = foundIn(await retried(2, () => within(PATIENCE.find, 'Firecrawl', (signal) => post('search', wish, signal))));
  const wanted = choose(found).slice(0, MOST_PAGES);
  if (!wanted.length) return [];

  const read: (RawPage | null)[] = wanted.map(() => null);
  const pages = () => read.filter((p) => p !== null);
  let tooMany = false;
  const stop = new AbortController();
  await new Promise<void>((done) => {
    const clock = setTimeout(done, PATIENCE.read);
    const reading = wanted.map(async (url, i) => {
      try {
        const answer = await post('scrape', { url, formats: ['markdown'], onlyMainContent: true, maxAge: WEEK, timeout: PATIENCE.read }, stop.signal);
        read[i] = pageIn(url, answer);
      } catch (error) {
        tooMany ||= error instanceof Refused && error.status === 429;
      }
      if (enough(pages())) done();
    });
    void Promise.all(reading).then(() => {
      clearTimeout(clock);
      done();
    });
  });
  stop.abort();
  // Ten pages a minute may be read one by one. A search that brings its texts along counts as one.
  return !pages().length && tooMany ? searchWithTexts(wish) : pages();
}

const searchWithTexts = (wish: Search): Promise<RawPage[]> =>
  within(PATIENCE.both, 'Firecrawl', async (signal) =>
    listIn(await post('search', { ...wish, limit: MOST_PAGES, scrapeOptions: { formats: ['markdown'], onlyMainContent: true, maxAge: WEEK } }, signal))
      .flatMap(({ url, title, markdown }) => (markdown ? [{ url, title, markdown }] : [])));

class Refused extends Error {
  constructor(readonly status: number) {
    super(`Firecrawl says ${status}`);
  }
}

/** docs.firecrawl.dev/api-reference/endpoint/search and /scrape */
async function post(what: 'search' | 'scrape', body: object, signal: AbortSignal): Promise<{ data?: unknown }> {
  const res = await fetch(address(`https://api.firecrawl.dev/v2/${what}`), {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY ?? ''}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Refused(res.status);
  return (await res.json()) as { data?: unknown };
}

const words = (x: unknown): string | null => (typeof x === 'string' ? x : null);

function listIn({ data }: { data?: unknown }) {
  const web = (data as { web?: unknown } | undefined)?.web;
  if (!Array.isArray(web)) return [];
  return web.flatMap((e: Record<string, unknown> | null) =>
    typeof e?.url === 'string' ? [{ url: e.url, title: words(e.title), about: words(e.description), markdown: words(e.markdown) }] : [],
  );
}
const foundIn = (answer: { data?: unknown }): Found[] => listIn(answer).map(({ url, title, about }) => ({ url, title, about }));

function pageIn(url: string, { data }: { data?: unknown }): RawPage | null {
  const { markdown, metadata } = (data ?? {}) as { markdown?: unknown; metadata?: { title?: unknown; statusCode?: unknown } };
  if (typeof markdown !== 'string' || (typeof metadata?.statusCode === 'number' && metadata.statusCode >= 400)) return null;
  return { url, title: words(metadata?.title), markdown };
}
