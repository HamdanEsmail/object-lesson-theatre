// Asks Firecrawl the way the app does and measures every part: finding in the whole web, finding only at places we know,
// and reading the best five side by side. Runs in the workflow "Try the writer" when the wishes hold `searches`. Costs no
// money, but 4 credits a question and 1 for every page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const [wishes, out] = process.argv.slice(2);
const { name, searches = [], known = [], compare } = JSON.parse(readFileSync(wishes, 'utf8'));
if (!searches.length) process.exit(0);
await build({ entryPoints: ['writer/index.ts'], bundle: true, format: 'esm', outfile: '/tmp/writer-only.mjs', logLevel: 'error' });
const { searchesFor, whatToRead, trust } = await import('/tmp/writer-only.mjs');
const WEEK = 7 * 24 * 3_600_000;
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function post(what, body) {
  const start = Date.now();
  const res = await fetch(`https://api.firecrawl.dev/v2/${what}`, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const answer = await res.json().catch(() => ({}));
  return { seconds: ((Date.now() - start) / 1000).toFixed(1), status: res.status, answer };
}
const lines = [];
for (const { question, query, wide } of searches) {
  const { includeDomains: _, ...open } = searchesFor({ search: [query, query] }, false)[0];
  if (compare) {
    // Which way of asking is quick and still finds good places? One after the other, so that they do not wait for each other.
    const sites = (list) => list.map((k) => `site:${k}`).join(' OR ');
    const ways = {
      'whole web, nobody excluded': open, 'known places as a list': { ...open, includeDomains: known }, 'known places, half of them': { ...open, includeDomains: known.slice(0, 11) },
      'edu, gov, wikipedia as words': { ...open, query: `${query} (${sites(['edu', 'gov', 'wikipedia.org'])})` }, 'known places as words': { ...open, query: `${query} (${sites(known.slice(0, 16))})` },
      'known places, expert words': { ...open, query: wide, includeDomains: known },
    };
    lines.push(`## ${question}`, '');
    for (const [way, body] of Object.entries(ways)) {
      const { seconds, status, answer } = await post('search', body);
      const web = (answer.data?.web ?? []).filter((e) => e?.url);
      lines.push(`- ${way}: ${seconds} s, ${status}, ${web.length} found, ${answer.creditsUsed ?? '?'} credits. ${web.map((e) => e.url).join(' ')}`);
      await nap(1500);
    }
    lines.push('');
    continue;
  }
  const lists = await Promise.all([post('search', open), post('search', { ...open, includeDomains: known })]);
  lines.push(`## ${question}`, '');
  const found = lists.map(({ seconds, status, answer }, i) => {
    const web = (answer.data?.web ?? []).filter((e) => e?.url).map((e) => ({ url: e.url, title: e.title, about: e.description }));
    lines.push(`${i ? 'Known places' : 'Whole web'}: ${seconds} s, ${status}, ${web.length} found ${answer.error ?? answer.warning ?? ''}`, ...web.map((f) => `- trust ${trust(f.url)}: ${f.url}`), '');
    return web;
  });
  const mixed = [];
  for (let i = 0; i < 10; i++) for (const list of found) if (list[i] && !mixed.some((m) => m.url === list[i].url)) mixed.push(list[i]);
  const wanted = whatToRead(mixed, question);
  const from = Date.now();
  const read = await Promise.all(wanted.slice(0, 5).map(async (url) => {
    const { seconds, status, answer } = await post('scrape', { url, formats: ['markdown'], onlyMainContent: true, maxAge: WEEK, timeout: 20_000 });
    return `- ${seconds} s, ${status}, page ${answer.data?.metadata?.statusCode ?? '?'}, ${answer.data?.metadata?.cacheState ?? '?'}, ${answer.data?.markdown?.length ?? 0} letters, ${answer.data?.metadata?.creditsUsed ?? '?'} credits: ${url} ${answer.error ?? ''}`;
  }));
  lines.push(`Reading: ${((Date.now() - from) / 1000).toFixed(1)} s`, ...read, '', `Would come next: ${wanted.slice(5, 9).join(' ')}`, '');
  await nap(32_000); // ten pages a minute
}
mkdirSync(`${out}/${name}`, { recursive: true });
writeFileSync(`${out}/${name}/README.md`, `# ${name}\n\n${lines.join('\n')}\n`);
