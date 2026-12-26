// Makes one real show at the deployment, the way a family's phone would, and writes down everything about it.
//   node tools/real-show.mjs <wish.json> <folder>     wish: {"photo": "breakfast" or an address, "question": …, "film": …,
//   "settings": {"SCRIPT_EFFORT": "low"}}, or {"code": "v4fmrd"} to bring back a show that exists, which costs nothing;
//   {"codes": [...]} brings back several.
// Runs in the workflow "Real show": the deploy key lets it in by the door and lets it read the dossier.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ConvexClient } from 'convex/browser';
import { anyApi as api } from 'convex/server';
import { addresses, deployKey, doorCode } from './deployment.mjs';

const [wishFile, folder] = process.argv.slice(2);
const wish = JSON.parse(readFileSync(wishFile, 'utf8'));
const convex = (...args) =>
  execFileSync('npx', ['convex', ...args], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...(deployKey() && { CONVEX_DEPLOY_KEY: deployKey() }) } });
/** Private tables are not kept: {"forget": ["v4fmrd"]} takes the show, its photo and its voices away at once. */
const forget = () => wish.forget?.forEach((code) => console.log(`${code}: ${convex('run', 'cleaning:forget', JSON.stringify({ code })).trim()} shows forgotten`));
if (wish.codes) {
  for (const code of wish.codes) {
    writeFileSync('/tmp/one-wish.json', JSON.stringify({ code }));
    execFileSync(process.execPath, [process.argv[1], '/tmp/one-wish.json', folder], { stdio: 'inherit' });
  }
  process.exit(0);
}
if (!wish.question && !wish.code) {
  forget();
  console.log('No question, no show.');
  process.exit(0);
}
/** What may be tried out for the length of one show. */
const settings = Object.entries(wish.settings ?? {}).filter(([name]) => name === 'SCRIPT_EFFORT');
for (const [name, value] of settings) convex('env', 'set', name, value);
process.on('exit', () => settings.forEach(([name]) => convex('env', 'remove', name))); // whatever happens

const url = process.env.VITE_CONVEX_URL ?? addresses().api;
const client = new ConvexClient(url);
const device = `real-show-${Date.now().toString(36)}`;
const seconds = (ms) => Math.round(ms / 100) / 10;

const until = (query, args, isDone, patience) =>
  new Promise((done, late) => {
    const clock = setTimeout(() => late(new Error(`no end after ${patience} s`)), patience * 1000);
    const stop = client.onUpdate(query, args, (value) => {
      if (!isDone(value)) return;
      clearTimeout(clock);
      stop();
      done(value);
    });
  });

const asked = wish.code ? { code: wish.code } : await order();
console.log('code', asked.code);

let problem = null;
try {
  await until(api.shows.view, { code: asked.code, device }, (s) => ['done', 'refused', 'failed'].includes(s?.status), 330);
} catch (error) {
  problem = error.message;
}
await new Promise((ok) => setTimeout(ok, 1500)); // the drafts are written just after the last scene
const here = `${folder}/${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-${asked.code}`;
mkdirSync(`${here}/clips`, { recursive: true });
const view = await client.query(api.shows.view, { code: asked.code, device });
const scenes = await client.query(api.shows.scenes, { code: asked.code });
for (const scene of scenes) {
  for (const clip of scene.clips) {
    const file = `clips/${scene.n}-${clip.beat}.mp3`;
    writeFileSync(`${here}/${file}`, Buffer.from(await (await fetch(clip.url)).arrayBuffer()));
    clip.url = file;
  }
}
for (const [name, address] of Object.entries({ photo: view.photo.photoUrl, empty: view.photo.emptyUrl })) {
  // `private`: a table at home or in a restaurant is nobody's business but the family's.
  if (address?.startsWith('http') && !wish.private) writeFileSync(`${here}/${name}.jpg`, Buffer.from(await (await fetch(address)).arrayBuffer()));
}
writeFileSync(`${here}/show.json`, JSON.stringify({ view, scenes }, null, 1));
const dossier = JSON.parse(convex('run', 'shows:dossier', JSON.stringify({ code: asked.code })));
writeFileSync(`${here}/dossier.json`, JSON.stringify(dossier, null, 1));
writeFileSync(`${here}/README.md`, story(dossier, problem));
console.log(story(dossier, problem).slice(0, 6000));
await client.close();
process.exit(view.status === 'done' ? 0 : 1);

async function order() {
  if (!(await client.mutation(api.house.door, { device, code: doorCode() }))) console.log('there is no door, or it did not open');
  const table = wish.photo === 'breakfast' ? { table: 'breakfast' } : { photoId: await photograph(wish.photo) };
  const asked = await client.mutation(api.shows.ask, { device, ...table, question: wish.question, kind: wish.film });
  if (asked.no) throw new Error(asked.no.say);
  convex('run', 'telemetry:ours', JSON.stringify({ code: asked.code })); // our own words may be read in Sentry
  return asked;
}

async function photograph(address) {
  const jpeg = Buffer.from(await (await fetch(address)).arrayBuffer());
  await client.mutation(api.house.warm, { device });
  const to = await client.mutation(api.photos.uploadUrl, { device });
  const { storageId } = await (await fetch(to, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg })).json();
  const photoId = await client.mutation(api.photos.start, { device, file: storageId, width: 0, height: 0 });
  await until(api.photos.view, { photoId }, (p) => p?.status !== 'cutting', 90);
  return photoId;
}

function story({ show, steps, photoSteps, scenes, drafts }, problem) {
  const t0 = show.createdAt;
  const cents = (list) => (list.reduce((sum, s) => sum + s.micros, 0) / 10_000).toFixed(2);
  const row = (s) => `| ${s.key} | ${s.partner} | ${seconds(s.startedAt - t0)} | ${s.endedAt ? seconds(s.endedAt - s.startedAt) : 'open'} | ${(s.micros / 10_000).toFixed(2)} | ${(s.failed ?? s.note ?? '').replace(/\|/g, '/')} |`;
  const { sheet } = show;
  return [
    `# ${show.header?.title ?? 'No title'}`,
    `${show.asked}\n\n${show.kind}, code ${show.code}, ${show.status}${show.problem ? `: ${show.problem.say}` : ''}${problem ? ` (${problem})` : ''}${settings.length ? `, with ${settings.map((s) => s.join('=')).join(', ')}` : ''}`,
    `Curtain after ${show.curtainAt ? seconds(show.curtainAt - t0) : '?'} s, last scene after ${show.doneAt ? seconds(show.doneAt - t0) : '?'} s, ${cents([...photoSteps, ...steps])} cents, ${scenes.reduce((n, s) => n + s.clips.length, 0)} clips, ${Math.round(scenes.reduce((n, s) => n + s.clips.reduce((m, c) => m + c.seconds, 0), 0))} s of speech.`,
    `## Steps\n\n| step | partner | begins at | takes | cents | says |\n|---|---|---|---|---|---|\n${[...photoSteps, ...steps].map(row).join('\n')}`,
    `## Scenes\n\n${scenes.map((s) => `- ${s.n} ${s.scene.piece}: out after ${seconds(s.at - t0)} s${s.skip ? ', LEFT OUT' : ''}, ${s.clips.length} clips`).join('\n')}`,
    sheet ? `## Answer sheet\n\n\`\`\`json\n${JSON.stringify(sheet, null, 1)}\n\`\`\`` : '',
    ...drafts.map((d) => `## ${d.what}\n\n\`\`\`\n${d.text}\n\`\`\``),
  ].join('\n\n') + '\n';
}
