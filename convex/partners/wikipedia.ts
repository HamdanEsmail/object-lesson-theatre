import type { RawPage } from '../../writer';
import { within } from '../lib/time';
import { address } from './address';

const PATIENCE = 7_000;
const ARTICLES = 3;

/**
 * The encyclopedia answers in a second, without a key and without a price. It steps in when Firecrawl has no time for us,
 * because several families ask in the same minute, or when it found too little.
 */
export const encyclopedia = (queries: string[]): Promise<RawPage[]> =>
  within(PATIENCE, 'Wikipedia', async (signal) => {
    const lists = await Promise.all([...new Set(queries)].map((q) => titles(q, signal)));
    const best = Array.from({ length: 10 }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
    return (await Promise.all([...new Set(best)].slice(0, ARTICLES).map((title) => article(title, signal)))).flat();
  });

/** It looks for articles with every one of the words. A long question has none, so any of the words will do then. */
async function titles(query: string, signal: AbortSignal): Promise<string[]> {
  const look = async (srsearch: string) => {
    const { query: found } = await ask<{ search?: { title: string }[] }>({ list: 'search', srsearch, srlimit: '6' }, signal);
    return (found?.search ?? []).map((s) => s.title);
  };
  const exact = await look(query);
  return exact.length >= 2 ? exact : [...exact, ...(await look((query.match(/[\w-]{3,}/g) ?? []).join(' OR ')))];
}

async function article(title: string, signal: AbortSignal): Promise<RawPage[]> {
  const { query } = await ask<{ pages?: { title: string; extract?: string }[] }>({ prop: 'extracts', explaintext: '1', redirects: '1', titles: title }, signal);
  // One line is one paragraph there, and in Markdown there is an empty line between two of them.
  return (query?.pages ?? []).flatMap((p) => (p.extract ? [{ url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, title: p.title, markdown: p.extract.replace(/\n+/g, '\n\n') }] : []));
}

/** mediawiki.org/wiki/API:Search and Extension:TextExtracts. Whoever asks says who they are. */
async function ask<T>(what: Record<string, string>, signal: AbortSignal): Promise<{ query?: T }> {
  const res = await fetch(address(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...what })}`), {
    signal, headers: { 'User-Agent': `ObjectLesson/1.0 (${process.env.CONVEX_SITE_URL ?? 'a school project'})` },
  });
  if (!res.ok) throw new Error(`Wikipedia says ${res.status}`);
  return (await res.json()) as { query?: T };
}
