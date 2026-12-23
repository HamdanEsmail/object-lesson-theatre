// Asks Firecrawl the way the app does and measures every part: finding in the whole web, finding only at places we know,
// and reading the best five side by side. Runs in the workflow "Try the writer" when the wishes hold `searches`. Costs no
// money, but 4 credits a question and 1 for every page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const [wishes, out] = process.argv.slice(2);
const { name, searches = [], known = [] } = JSON.parse(readFileSync(wishes, 'utf8'));
if (!searches.length) process.exit(0);
await build({ entryPoints: ['writer/index.ts'], bundle: true, format: 'esm', outfile: '/tmp/writer-only.mjs', logLevel: 'error' });
const { searchFor, whatToRead, trust } = await import('/tmp/writer-only.mjs');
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
for (const { question, query } of searches) {
  const wish = searchFor({ search: [query, query] }, false), { excludeDomains: _, ...open } = wish;
  const lists = await Promise.all([post('search', wish), post('search', { ...open, includeDomains: known })]);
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
