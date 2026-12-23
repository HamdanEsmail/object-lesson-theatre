import { address } from './address';
import { type Librarian, PATIENCE, Refused, words } from './search';

/** Steps in when Firecrawl has no time for us. Free: 30 lists a minute, a thousand pages a day. */
export const tinyfish: Librarian = {
  name: 'TinyFish',
  /** docs.tinyfish.ai/api-reference/search-the-web */
  async find({ query, includeDomains }, signal) {
    const asked = new URLSearchParams({ query, language: 'en', ...(includeDomains && { include_domains: includeDomains.join(',') }) });
    const { results } = await ask<{ results?: unknown }>(`https://api.search.tinyfish.ai/?${asked}`, { signal });
    if (!Array.isArray(results)) return [];
    return results.flatMap((e: Record<string, unknown> | null) => (typeof e?.url === 'string' ? [{ url: e.url, title: words(e.title), about: words(e.snippet) }] : []));
  },
  /** docs.tinyfish.ai/fetch-api. What went wrong with a page stands beside the results, so an empty list is no page. */
  async read(url, signal) {
    const body = JSON.stringify({ urls: [url], format: 'markdown', per_url_timeout_ms: PATIENCE.all });
    const { results } = await ask<{ results?: { title?: unknown; text?: unknown }[] }>('https://api.fetch.tinyfish.ai', { method: 'POST', signal, body });
    const page = results?.[0];
    return typeof page?.text === 'string' && page.text ? { url, title: words(page.title), markdown: page.text } : null;
  },
};

export const hasTinyfish = () => !!process.env.TINYFISH_API_KEY;

async function ask<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(address(url), { ...init, headers: { 'X-API-Key': process.env.TINYFISH_API_KEY ?? '', 'Content-Type': 'application/json' } });
  if (!res.ok) throw new Refused('TinyFish', res.status);
  return (await res.json()) as T;
}
