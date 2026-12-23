import { address } from './address';
import { type Librarian, PATIENCE, Refused, words } from './search';

const WEEK = 7 * 24 * 3_600_000;

/** Our librarian: 2 credits for a list of up to ten addresses and 1 for every page. Ten lists and ten pages a minute. */
export const firecrawl: Librarian = {
  name: 'Firecrawl',
  async find(wish, signal) {
    const { data } = await post('search', wish, signal);
    const web = (data as { web?: unknown } | undefined)?.web;
    if (!Array.isArray(web)) return [];
    return web.flatMap((e: Record<string, unknown> | null) => (typeof e?.url === 'string' ? [{ url: e.url, title: words(e.title), about: words(e.description) }] : []));
  },
  async read(url, signal) {
    const { data } = await post('scrape', { url, formats: ['markdown'], onlyMainContent: true, maxAge: WEEK, timeout: PATIENCE.all }, signal);
    const { markdown, metadata } = (data ?? {}) as { markdown?: unknown; metadata?: { title?: unknown; statusCode?: unknown } };
    if (typeof markdown !== 'string' || (typeof metadata?.statusCode === 'number' && metadata.statusCode >= 400)) return null;
    return { url, title: words(metadata?.title), markdown };
  },
};

/** docs.firecrawl.dev/api-reference/endpoint/search and /scrape */
async function post(what: 'search' | 'scrape', body: object, signal: AbortSignal): Promise<{ data?: unknown }> {
  const res = await fetch(address(`https://api.firecrawl.dev/v2/${what}`), {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY ?? ''}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Refused('Firecrawl', res.status);
  return (await res.json()) as { data?: unknown };
}
