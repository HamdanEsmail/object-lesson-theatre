import type { RawPage, Search } from '../../writer';
import { sleep, within } from '../lib/time';
import { address } from './address';

/** Credits are few: 2 for the search and 1 for every page that is read. */
const MOST_PAGES = 5;
const PATIENCE = 22_000;

/** One search together with the texts of its pages. docs.firecrawl.dev/api-reference/endpoint/search */
export async function search(wish: Search): Promise<RawPage[]> {
  const ask = () =>
    within(PATIENCE, 'Firecrawl', async (signal) => {
      const res = await fetch(address('https://api.firecrawl.dev/v2/search'), {
        method: 'POST',
        signal,
        headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY ?? ''}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...wish, limit: Math.min(wish.limit, MOST_PAGES) }),
      });
      if (!res.ok) throw new Error(`Firecrawl says ${res.status}`);
      const answer = (await res.json()) as { data?: { web?: unknown } };
      return pagesOf(answer.data?.web);
    });
  try {
    return await ask();
  } catch {
    await sleep(800);
    return ask();
  }
}

function pagesOf(web: unknown): RawPage[] {
  if (!Array.isArray(web)) return [];
  return web.flatMap((entry: { url?: unknown; title?: unknown; markdown?: unknown }) =>
    typeof entry?.url === 'string' && typeof entry.markdown === 'string'
      ? [{ url: entry.url, title: typeof entry.title === 'string' ? entry.title : null, markdown: entry.markdown }]
      : [],
  );
}
