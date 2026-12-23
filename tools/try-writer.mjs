// Lets Claude write plays from answer sheets of shows that exist, and measures it: when TITLE came, when the first scene
// could go on stage, when it was done, what it cost, which rules are broken. Nothing is checked or spoken.
// `sheets` does the same with the step before: one search for a question, then one answer sheet for every effort.
// Runs in the workflow "Try the writer" with .github/try-writer.json. A play costs 10 to 25 cents, a sheet about 5.
import Anthropic from '@anthropic-ai/sdk';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const [wishes, shows, out] = process.argv.slice(2);
const { name, plays = [], sheets = [] } = JSON.parse(readFileSync(wishes, 'utf8'));
if (!plays.length && !sheets.length) process.exit(0);
if (plays.length > 4 || sheets.length > 2) throw new Error('at most four plays and two questions in one run');

await build({
  stdin: { contents: "export * from './writer'; export * from './shared/script'; export * from './shared/lint'; export { costOf } from './convex/lib/money'; export { search } from './convex/partners/firecrawl';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', outfile: '/tmp/writer.mjs', logLevel: 'error',
});
const { scriptAsk, sheetAsk, requestOf, ScriptReader, readScript, lint, costOf, search, searchesFor, pickPages, plentyOfPages, whatToRead, isShop, trust, checkQuotes, isGap, isSolid } = await import('/tmp/writer.mjs');
const folders = execFileSync('ls', [shows], { encoding: 'utf8' }).split('\n');
const read = (code, file) => JSON.parse(readFileSync(`${shows}/${folders.findLast((f) => f.endsWith(code))}/${file}`, 'utf8'));
const claude = new Anthropic({ maxRetries: 0, timeout: 170_000, logLevel: 'off' });

async function write({ code, effort, model, seed }) {
  const { show } = read(code, 'dossier.json');
  const { things } = show.table ? JSON.parse(readFileSync(`public/tables/${show.table}/table.json`, 'utf8')) : read(code, 'show.json').view.photo;
  const ask = scriptAsk({ sheet: show.sheet, things: things.filter((t) => show.cast.includes(t.id)), kind: show.kind, place: 'a table at home', seed: seed ?? show.seed, ...(effort && { effort }) });
  if (model) ask.model = model;
  const reader = new ScriptReader(), start = Date.now(), at = {}, since = () => (Date.now() - start) / 1000;
  let text = '', thoughts = '', usage = {}, end = null;
  const events = await claude.messages.create({ ...requestOf(ask), thinking: { type: 'adaptive', display: 'summarized' }, stream: true });
  for await (const e of events) {
    if (e.type === 'message_start') usage = { ...e.message.usage };
    if (e.type === 'content_block_delta' && e.delta.type === 'thinking_delta') thoughts += e.delta.thinking;
    if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
      at.words ??= since();
      text += e.delta.text;
      for (const x of reader.push(e.delta.text)) {
        if (x.type === 'header') at.header ??= since();
        if (x.type === 'scene' && x.scene.n > 2) at.scene ??= since();
      }
    }
    if (e.type === 'message_delta') (end = e.delta.stop_reason), (usage = { ...usage, ...e.usage });
  }
  at.done = since();
  const { script, problems } = readScript(text);
  const broken = [...problems.filter((p) => p.level === 'broken'), ...lint(script, show.sheet)].map((p) => `- ${p.where}: ${p.say}`);
  const cents = costOf(ask.model, usage) / 10_000;
  const row = `| ${code} | ${ask.model} ${ask.effort} | ${[at.words, at.header, at.scene, at.done].map((s) => s?.toFixed(1)).join(' | ')} | ${usage.output_tokens} | ${usage.output_tokens_details?.thinking_tokens ?? '?'} | ${cents.toFixed(1)} | ${broken.length} | ${end} |`;
  return { row, cents, text: `## ${code}, ${ask.model}, ${ask.effort}\n\n${broken.join('\n') || 'No rule broken.'}\n\n\`\`\`\n${text}\n\`\`\`\n\n<details><summary>What it thought about, summed up</summary>\n\n${thoughts}\n\n</details>\n\nUsage: ${JSON.stringify(usage)}` };
}

/** The pages come once, so that every effort reads the same ones. */
async function answer({ question, query = question, efforts }) {
  const start = Date.now();
  const raw = await search(searchesFor({ search: [query, query] }, false), { choose: (found, early) => whatToRead(found, question, early), enough: (pages) => plentyOfPages(pickPages(pages, question)) });
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  const pages = pickPages(raw, question);
  const found = raw.map((r) => `- ${pages.some((p) => p.url === r.url) ? 'read' : isShop(r) ? 'shop' : 'left out'}, trust ${trust(r.url)}: ${r.url}`).join('\n');
  const tries = await Promise.all(efforts.map(async (effort) => {
    const ask = { ...sheetAsk(question, pages, false), effort };
    const from = Date.now();
    const { content, usage } = await claude.messages.create(requestOf(ask));
    const took = ((Date.now() - from) / 1000).toFixed(1);
    const cents = costOf(ask.model, usage) / 10_000;
    const row = (verdict) => `| ${question} | ${ask.model} ${effort} | | | | ${took} | ${usage.output_tokens} | ${usage.output_tokens_details?.thinking_tokens ?? '?'} | ${cents.toFixed(1)} | ${verdict} | |`;
    try {
      const sheet = ask.read(content.filter((c) => c.type === 'text').map((c) => c.text).join(''));
      const checked = isGap(sheet) ? null : checkQuotes(sheet, pages);
      return { cents, row: row(checked ? `${checked.lost.length} quotes lost, ${isSolid(checked.sheet) ? 'solid' : 'NOT solid'}` : `not enough, lacks: ${sheet.lacks}`), text: `### ${effort}\n\n\`\`\`json\n${JSON.stringify(checked?.sheet ?? null, null, 1)}\n\`\`\`` };
    } catch (e) {
      return { cents, row: row(`cannot be used: ${e.message}`), text: '' };
    }
  }));
  return { row: tries.map((t) => t.row).join('\n'), cents: tries.reduce((s, t) => s + t.cents, 0), text: `## ${question}\n\nThe search took ${seconds} s.\n${found}\n\n${tries.map((t) => t.text).join('\n\n')}` };
}

const failed = (who) => (e) => ({ row: `| ${who} | failed: ${String(e.message ?? e).slice(0, 300)} |`, cents: 0, text: '' });
const done = await Promise.all([...sheets.map((s) => answer(s).catch(failed(s.question))), ...plays.map((p) => write(p).catch(failed(p.code)))]);
mkdirSync(`${out}/${name}`, { recursive: true });
writeFileSync(`${out}/${name}/README.md`, `# ${name}\n\n| show | writer | first word | header | first scene | done (s) | tokens out | of them thinking | cents | broken rules | end |\n|---|---|---|---|---|---|---|---|---|---|---|\n${done.map((d) => d.row).join('\n')}\n\n${done.reduce((s, d) => s + d.cents, 0).toFixed(1)} cents.\n\n${done.map((d) => d.text).join('\n\n')}\n`);
