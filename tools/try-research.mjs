// Lets the researcher of the app answer questions and nothing more: no film, no voices. Every question becomes a trace in
// Sentry (environment "trial", tag `arm`), so that two versions of the researcher can be held side by side.
//   node tools/try-research.mjs <wishes.json> <folder>
//   wishes: {"name": …, "research": {"questions": [...], "arms": {"before": "<commit>", "after": ""}}}     no commit: the code as it is
// Runs in the workflow "Try the writer". A question costs 2 to 10 cents an arm. The questions are ours, so their words may be read.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { deployKey } from './deployment.mjs';

const [wishes, out] = process.argv.slice(2);
const { name, library, research } = JSON.parse(readFileSync(wishes, 'utf8'));
if (!research) process.exit(0);
const { questions, arms } = research;
if (questions.length * Object.keys(arms).length > 30) throw new Error('at most 30 questions in one run');
if (library === 'tinyfish') process.env.FIRECRAWL_API_KEY = ''; // its credits are for the visitors

const git = (...words) => execFileSync('git', words, { stdio: 'inherit' });
/** The researcher as it was at a commit, or as it is now. */
async function codeOf(arm, commit) {
  const folder = commit ? `/tmp/code-${arm}` : process.cwd(), outfile = `/tmp/research-${arm}.mjs`;
  if (commit) {
    git('fetch', '--quiet', '--depth', '1', 'origin', commit);
    git('worktree', 'add', '--quiet', '--detach', folder, commit);
    symlinkSync(`${process.cwd()}/node_modules`, `${folder}/node_modules`);
  }
  await build({
    stdin: { contents: "export { answer } from './convex/chain/show'; export { crewFor } from './convex/partners'; export { gateAsk } from './writer'; export { traceOf } from './convex/lib/trace'; export { post, posted, messageOf } from './convex/lib/report';", resolveDir: folder, loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'error', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  return import(outfile);
}

async function ask(question, arm, { answer, crewFor, gateAsk, traceOf, messageOf }) {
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
  const words = ({ key, lost, note }) => {
    if (key === 'gate') return { asked: question, said: `Let it in: ${gate.question}\nSearches: ${(gate.halves ?? gate.search).join(' / ')}` };
    if (key.startsWith('search')) return { asked: gate.question, said: note ?? lost ?? 'nothing' };
    return { asked: gate.question, said: lost ? notes.find((n) => n.what.startsWith(`sheet ${key.split('-')[1] ?? 1}`))?.text ?? lost : sheet ? [sheet.answer, ...sheet.facts.map((f) => `- ${f.say}`)].join('\n') : '' };
  };
  const show = { kind: 'detective', tone: 'playful', status: sheet ? 'done' : 'failed', table: 'breakfast', createdAt, doneAt, ...(!sheet && { problem: { kind: 'no-sources', say: '' } }) };
  const trace = traceOf(show, steps, words);
  return { question, gate, sheet, steps, notes, seconds: (doneAt - createdAt) / 1000, trace: { ...trace, transaction: 'research only', environment: 'trial', tags: { ...trace.tags, arm } } };
}

const cents = (list) => list.reduce((sum, s) => sum + s.micros, 0) / 10_000;
const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const roundsOf = (r) => r.steps.filter((s) => s.key.startsWith('sheet')).length;
const outcome = (r) => (r.sheet ? (r.sheet.half ? 'one half' : 'yes') : 'NO');

function leave(arm, results) {
  const ran = results.filter((r) => !r.error), good = ran.filter((r) => r.sheet), halves = good.filter((r) => r.sheet.half).length;
  const sum = `${good.length} of ${results.length} questions answered${halves ? ` (${halves} of them only one half)` : ''}, ${good.filter((r) => roundsOf(r) === 1).length} of them in the first round. ${mean(ran.map((r) => r.seconds)).toFixed(1)} s and ${mean(ran.map((r) => cents(r.steps))).toFixed(1)} cents a question.`;
  const table = results.map((r) => (r.error ? `| ${r.question} | ERROR ${r.error} | | | | |` : `| ${r.question} | ${outcome(r)} | ${roundsOf(r)} | ${r.seconds.toFixed(1)} | ${cents(r.steps).toFixed(1)} | ${r.trace.contexts.trace.trace_id} |`));
  const more = ran.map(({ question, gate, steps, notes, sheet }) => [
    `## ${question}`, `Searches: ${gate.search.join(' / ')}${gate.halves ? `\n\nHalves: ${gate.halves.join(' / ')}` : ''}`,
    steps.map((s) => `- ${s.key} ${s.partner} ${((s.endedAt - s.startedAt) / 1000).toFixed(1)} s ${s.note ?? ''} ${s.lost ?? ''}${s.failed ?? ''}`).join('\n'),
    ...notes.map((n) => `### ${n.what}\n\n${n.text}`),
    ...(sheet ? [`${sheet.half ? `Only: ${sheet.question}\n\nOpen: ${sheet.doubt?.text}\n\n` : ''}Answer: ${sheet.answer}`, sheet.facts.map((f) => `- ${f.id} ${f.say} ("${f.quote}" ${sheet.sources[f.source]?.url})`).join('\n')] : []),
  ].join('\n\n'));
  mkdirSync(`${out}/${name}-${arm}`, { recursive: true });
  writeFileSync(`${out}/${name}-${arm}/README.md`, `# ${name}, ${arm}\n\n${sum}\n\n| question | answered | rounds | seconds | cents | trace |\n|---|---|---|---|---|---|\n${table.join('\n')}\n\n${more.join('\n\n')}\n`);
  console.log(`${arm}: ${sum}`);
}

process.env.SENTRY_DSN = execFileSync('npx', ['convex', 'env', 'get', 'SENTRY_DSN'], { encoding: 'utf8', env: { ...process.env, CONVEX_DEPLOY_KEY: deployKey() } }).trim();
// One arm after the other: TinyFish allows 30 searches a minute.
for (const [arm, commit] of Object.entries(arms)) {
  const code = await codeOf(arm, commit), waiting = [...questions], results = [];
  await Promise.all([1, 2].map(async () => {
    for (let q; (q = waiting.shift()); ) results.push(await ask(q, arm, code).catch((error) => ({ question: q, error: code.messageOf(error) })));
  }));
  for (const { trace } of results) if (trace) code.post('transaction', trace), await code.posted();
  leave(arm, results);
}
