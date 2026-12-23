import type { Found, RawPage, Search } from '../../writer';
import { within } from '../lib/time';
import { address } from './address';

/** Credits are few: 2 for a list of up to ten addresses and 1 for every page that is read. */
const MOST_PAGES = 5;
/** Finding takes six to nine seconds. A page of a museum is there in one or two, a small one may take thirteen. */
const PATIENCE = { find: 12_000, all: 16_000, texts: 20_000 };
const WEEK = 7 * 24 * 3_600_000;

/** What decides which pages are read, and when we have read enough. Both know nothing about Firecrawl. */
export interface Reader {
  /** `early`: other searches are still under way, so only what is worth reading in any case. */
  choose(found: Found[], early: boolean): string[];
  enough(pages: RawPage[]): boolean;
}

/** Searches in several places at once, reads the best pages as soon as they are known, and stops when it is enough. */
export async function search(wishes: Search[], { choose, enough }: Reader): Promise<RawPage[]> {
  const lists: Found[][] = wishes.map(() => []), asked = new Set<string>(), pages: RawPage[] = [], failures: unknown[] = [];
  const stop = new AbortController();
  let searching = wishes.length, reading = 0, useless = 0, tooMany = false;
  await new Promise<void>((done) => {
    const clock = setTimeout(over, PATIENCE.all);
    function over() {
      clearTimeout(clock);
      stop.abort();
      done();
    }
    function look() {
      if (stop.signal.aborted) return;
      if (enough(pages)) return over();
      const next = choose(inTurn(lists), searching > 0).filter((url) => !asked.has(url)).slice(0, tooMany ? 0 : MOST_PAGES + Math.min(useless, 3) - asked.size);
      for (const url of next) {
        asked.add(url);
        reading++;
        read(url, stop.signal).then((page) => (page ? pages.push(page) : useless++), (error) => {
          if (error instanceof Refused && error.status === 429) tooMany = true;
          else useless++;
        }).finally(() => (reading--, look()));
      }
      if (!searching && !reading) over();
    }
    wishes.forEach((wish, i) => {
      within(PATIENCE.find, 'Firecrawl', (signal) => post('search', wish, signal))
        .then((answer) => (lists[i] = foundIn(answer)), (error) => failures.push(error))
        .finally(() => (searching--, look()));
    });
  });
  if (failures.length === wishes.length) throw failures[0];
  // Ten pages a minute may be read one by one. A search that brings its texts along counts as one.
  return tooMany && !enough(pages) ? [...pages, ...(await searchWithTexts(wishes[0]!).catch((): RawPage[] => []))] : pages;
}

/** The first of every list, then the second of every list. */
const inTurn = (lists: Found[][]): Found[] => {
  const longest = Math.max(...lists.map((l) => l.length));
  const all = Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
  return all.filter((f, i) => all.findIndex((g) => g.url === f.url) === i);
};

const read = async (url: string, signal: AbortSignal): Promise<RawPage | null> =>
  pageIn(url, await post('scrape', { url, formats: ['markdown'], onlyMainContent: true, maxAge: WEEK, timeout: PATIENCE.all }, signal));

const searchWithTexts = (wish: Search): Promise<RawPage[]> =>
  within(PATIENCE.texts, 'Firecrawl', async (signal) =>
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
