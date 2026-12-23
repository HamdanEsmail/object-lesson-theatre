// Plays one show against a backend, step by step, and prints what the app would see with the times.
//   node tools/play-local.mjs [breakfast|photo] [soap|detective] ["question"]
// `photo` uploads the breakfast photo as a visitor would; `breakfast` takes our own table.
import { readFileSync } from 'node:fs';
import { ConvexClient } from 'convex/browser';
import { anyApi as api } from 'convex/server';

const [from = 'photo', kind = 'detective', question = 'Why do my fingers go wrinkly in the bath?'] = process.argv.slice(2);
const url = process.env.VITE_CONVEX_URL ?? /^VITE_CONVEX_URL=(.*)$/m.exec(readFileSync('.env.local', 'utf8'))?.[1];
const client = new ConvexClient(url);
const device = `local-${Math.random().toString(36).slice(2, 12)}`;
const born = Date.now();
const say = (...words) => console.log(`${((Date.now() - born) / 1000).toFixed(1).padStart(6)} s `, ...words);

function follow(query, args, isDone, see) {
  return new Promise((done) => {
    const end = client.onUpdate(query, args, (value) => {
      see(value);
      if (isDone(value)) done((end(), value));
    });
  });
}
const steps = () => {
  const seen = new Map();
  return (view) => {
    for (const s of view?.steps ?? []) {
      const state = s.endedAt ? 'done' : 'begun';
      if (seen.get(s.key) === state) continue;
      seen.set(s.key, state);
      say(state === 'done' ? `  ✓ ${s.label} (${s.partner}, ${((s.endedAt - s.startedAt) / 1000).toFixed(1)} s)${s.note ? `: ${s.note}` : ''}` : `  … ${s.label}`);
    }
  };
};

console.log('house', await client.query(api.house.status, { device }));
const table = from === 'photo' ? { photoId: await upload() } : { table: from };
const asked = await client.mutation(api.shows.ask, { device, ...table, question, kind });
if (asked.no) {
  console.log('no:', asked.no);
  process.exit(1);
}
say('asked, code', asked.code);
let out = 0;
const scenes = client.onUpdate(api.shows.scenes, { code: asked.code }, (all) => {
  for (const s of all.slice(out)) say(`SCENE ${s.n} ${s.piece}${s.skip ? ' (left out)' : ''}, ${s.beats.length} beats, ${s.clips.length} clips, ${s.drawn.length} drawn, ${s.pins.length} pins`);
  out = all.length;
});
const show = steps();
const over = ['done', 'refused', 'failed'];
const view = await follow(api.shows.view, { code: asked.code, device }, (s) => over.includes(s?.status), show);
await new Promise((ok) => setTimeout(ok, 400));
scenes();
say(view.status, view.problem ?? '', `title "${view.header?.title}", last scene ${view.last}, cost`, view.cost);
console.log('votes on:', view.ask, view.choices.map((c) => c.text));
await client.mutation(api.votes.put, { code: asked.code, voter: 'grandma', name: 'Grandma', round: 'before', choice: 0 });
console.log('board', JSON.stringify(await client.query(api.votes.board, { code: asked.code })));
for (const mark of ['guess', 'revealed', 'finished']) await client.mutation(api.shows.mark, { device, code: asked.code, mark });
const after = await client.query(api.shows.view, { code: asked.code, device });
console.log('programme:', after.programme?.answer, after.programme?.steps, 'right:', (await client.query(api.votes.board, { code: asked.code })).right);
await client.close();

async function upload() {
  const jpeg = readFileSync(process.env.PHOTO ?? 'public/tables/breakfast/photo.jpg');
  const to = await client.mutation(api.photos.uploadUrl, { device });
  const { storageId } = await (await fetch(to, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg })).json();
  const photoId = await client.mutation(api.photos.start, { device, file: storageId, width: 1600, height: 1200 });
  say('photo uploaded');
  const view = await follow(api.photos.view, { photoId }, (p) => p?.status !== 'cutting', steps());
  say(`photo ${view.status}`, view.problem ?? '', view.things.map((t) => t.name).join(', '));
  return photoId;
}
