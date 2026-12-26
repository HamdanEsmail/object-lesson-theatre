// What the films that are still kept have gone through: steps, seconds, and by which rules a play was sent back. For the builder,
// so without a word of the visitors: no question, no title, no name, no place where something was read.
//   node tools/lately.mjs <folder>
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deployKey } from './deployment.mjs';

const query = `
  const shows = await ctx.db.query('shows').order('desc').take(60);
  return Promise.all(shows.map(async (show) => {
    const [steps, drafts] = await Promise.all(['steps', 'drafts'].map((t) => ctx.db.query(t).withIndex('by_show', (q) => q.eq('show', show._id)).take(100)));
    const after = (at) => at && Math.round((at - show.createdAt) / 100) / 10;
    return {
      at: new Date(show.createdAt).toISOString(), kind: show.kind, tone: show.tone, status: show.status, why: show.problem?.kind, ours: !!show.table, curtain: after(show.curtainAt), done: after(show.doneAt),
      steps: steps.map((s) => [s.key.replace(/^draw-.*/, 'draw'), s.partner, after(s.startedAt), after(s.endedAt), s.micros, s.failed ? 'failed' : /object|repaired|left as|without a voice/.test(s.note ?? '') ? s.note : '']),
      refused: drafts.filter((d) => d.what.startsWith('problems of script')).flatMap((d) => d.text.split('\\n').map((line) => d.what.slice(-1) + ' ' + line.replace(/"[^"]*"/g, '"…"').replace(/intro of \\S+/, 'intro of …'))),
      repairs: drafts.filter((d) => /repair|left out|plain ending/.test(d.what)).map((d) => d.what),
    };
  }));`;
const said = execFileSync('npx', ['convex', 'run', '--inline-query', query], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, CONVEX_DEPLOY_KEY: deployKey() } });
const [folder] = process.argv.slice(2), films = JSON.parse(said);
mkdirSync(folder, { recursive: true });
writeFileSync(`${folder}/lately.json`, JSON.stringify(films, null, 1));
console.log(`${films.length} films`);
