// Lets the researcher of the app answer questions and nothing more: no film, no voices. Every question becomes a trace in
// Sentry (environment "trial", tag `arm`), so that two versions of the researcher can be held side by side.
//   node tools/try-research.mjs <wishes.json> <folder>     wishes: {"name": …, "research": {"arm": "before", "questions": [...]}}
// Runs in the workflow "Try the writer". A question costs 2 to 10 cents. The questions are ours, so their words may be read.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { deployKey } from './deployment.mjs';

const [wishes, out] = process.argv.slice(2);
const { name, library, research } = JSON.parse(readFileSync(wishes, 'utf8'));
if (!research) process.exit(0);
const { arm, questions, times = 1 } = research;
if (questions.length * times > 30) throw new Error('at most 30 questions in one run');
if (library === 'tinyfish') process.env.FIRECRAWL_API_KEY = ''; // its credits are for the visitors

await build({
  stdin: { contents: "export { answer } from './convex/chain/show'; export { crewFor } from './convex/partners'; export { gateAsk } from './writer'; export { traceOf } from './convex/lib/trace'; export { post, posted, messageOf } from './convex/lib/report';", resolveDir: '.', loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: '/tmp/research.mjs', logLevel: 'error', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
const { answer, crewFor, gateAsk, traceOf, post, posted, messageOf } = await import('/tmp/research.mjs');

async function ask(question) {
  const createdAt = Date.now(), steps = [], notes = [];
  /** Writes the same lines as the backend, only not into a database. */
  const log = {
    async run({ key, partner }, work, about) {
      const step = { key, partner, startedAt: Date.now(), micros: 0 };
      steps.push(step);
      try {
        const { value, micros, calls } = await work();
        Object.assign(step, { micros: micros ?? 0, calls }, about?.(value));
        return value;
      } catch (error) {
        Object.assign(step, { failed: messageOf(error), micros: error.micros ?? 0, calls: error.calls });
        throw error;
      } finally {
        step.endedAt = Date.now();
      }
    },
  };
  const crew = crewFor({});
  const gate = await log.run({ key: 'gate', partner: 'Claude' }, () => crew.ask(gateAsk(question)));
  const { sheet } = await answer(log, crew, gate, false, async (what, text) => void notes.push({ what, text }));
  const doneAt = Date.now();
  const words = ({ key, lost }) => {
    if (key === 'gate') return { asked: question, said: `Let it in: ${gate.question}\nSearches: ${gate.search.join(' / ')}` };
    if (!key.startsWith('sheet')) return null;
    return { asked: gate.question, said: lost ? notes.find((n) => n.what.startsWith(`sheet ${key.split('-')[1] ?? 1}`))?.text ?? lost : sheet ? [sheet.answer, ...sheet.facts.map((f) => `- ${f.say}`)].join('\n') : '' };
  };
  const show = { kind: 'detective', tone: 'playful', status: sheet ? 'done' : 'failed', table: 'breakfast', createdAt, doneAt, ...(!sheet && { problem: { kind: 'no-sources', say: '' } }) };
  const trace = traceOf(show, steps, words);
  return { question, gate, sheet, steps, notes, seconds: (doneAt - createdAt) / 1000, trace: { ...trace, transaction: 'research only', environment: 'trial', tags: { ...trace.tags, arm } } };
}

const waiting = Array.from({ length: times }, () => questions).flat(), results = [];
await Promise.all([1, 2].map(async () => {
  for (let q; (q = waiting.shift()); ) results.push(await ask(q).catch((error) => ({ question: q, error: messageOf(error) })));
}));
process.env.SENTRY_DSN = execFileSync('npx', ['convex', 'env', 'get', 'SENTRY_DSN'], { encoding: 'utf8', env: { ...process.env, CONVEX_DEPLOY_KEY: deployKey() } }).trim();
for (const { trace } of results) if (trace) post('transaction', trace), await posted();

const cents = (list) => list.reduce((sum, s) => sum + s.micros, 0) / 10_000;
const good = results.filter((r) => r.sheet), rounds = (r) => r.steps.filter((s) => s.key.startsWith('sheet')).length, mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const ran = results.filter((r) => !r.error);
const lines = [
  `# ${name}, ${arm}`,
  `${good.length} of ${results.length} questions answered, ${good.filter((r) => rounds(r) === 1).length} of them in the first round. ${mean(ran.map((r) => r.seconds)).toFixed(1)} s and ${mean(ran.map((r) => cents(r.steps))).toFixed(1)} cents a question.`,
  '| question | answered | rounds | seconds | cents | trace |\n|---|---|---|---|---|---|',
  ...results.map((r) => (r.error ? `| ${r.question} | ERROR ${r.error} | | | | |` : `| ${r.question} | ${r.sheet ? 'yes' : 'NO'} | ${rounds(r)} | ${r.seconds.toFixed(1)} | ${cents(r.steps).toFixed(1)} | ${r.trace.contexts.trace.trace_id} |`)),
];
const more = ran.map((r) => `## ${r.question}\n\nSearches: ${r.gate.search.join(' / ')}\n\n${r.steps.map((s) => `- ${s.key} ${s.partner} ${((s.endedAt - s.startedAt) / 1000).toFixed(1)} s ${s.note ?? ''} ${s.lost ?? ''}${s.failed ?? ''}`).join('\n')}\n\n${r.notes.map((n) => `### ${n.what}\n\n${n.text}`).join('\n\n')}\n\n${r.sheet ? `Answer: ${r.sheet.answer}\n\n${r.sheet.facts.map((f) => `- ${f.id} ${f.say} ("${f.quote}" ${r.sheet.sources[f.source]?.url})`).join('\n')}` : ''}`);
mkdirSync(`${out}/${name}-${arm}`, { recursive: true });
writeFileSync(`${out}/${name}-${arm}/README.md`, `${lines.slice(0, 3).join('\n\n')}\n${lines.slice(3).join('\n')}\n\n${more.join('\n\n')}\n`);
console.log(lines.slice(0, 2).join('\n'));
