// Lets Claude write plays from answer sheets of shows that exist, and measures it: when TITLE came, when the first scene
// could go on stage, when it was done, what it cost, which rules are broken. Nothing is searched, checked or spoken.
// Runs in the workflow "Try the writer" with .github/try-writer.json. A play costs 10 to 25 cents.
import Anthropic from '@anthropic-ai/sdk';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const [wishes, shows, out] = process.argv.slice(2);
const { name, plays } = JSON.parse(readFileSync(wishes, 'utf8'));
if (plays.length > 4) throw new Error('at most four plays in one run');

await build({
  stdin: { contents: "export * from './writer'; export * from './shared/script'; export * from './shared/lint'; export { costOf } from './convex/lib/money';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', outfile: '/tmp/writer.mjs', logLevel: 'error',
});
const { scriptAsk, requestOf, ScriptReader, readScript, lint, costOf } = await import('/tmp/writer.mjs');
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

const done = await Promise.all(plays.map((p) => write(p).catch((e) => ({ row: `| ${p.code} | failed: ${String(e.message ?? e).slice(0, 300)} |`, cents: 0, text: '' }))));
mkdirSync(`${out}/${name}`, { recursive: true });
writeFileSync(`${out}/${name}/README.md`, `# ${name}\n\n| show | writer | first word | header | first scene | done (s) | tokens out | of them thinking | cents | broken rules | end |\n|---|---|---|---|---|---|---|---|---|---|---|\n${done.map((d) => d.row).join('\n')}\n\n${done.reduce((s, d) => s + d.cents, 0).toFixed(1)} cents.\n\n${done.map((d) => d.text).join('\n\n')}\n`);
