// Builds the snapshot of the cutter at Daytona, tries it in a sandbox and writes the times to workshop.json.
// Runs in the workflow "Build the workshop": the key works only there. SDK_DIR is a folder with @daytona/sdk installed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { daytona } from '../convex/partners/daytona.ts';

const LABEL = 'object-lesson-try';
const PREFIX = 'object-lesson-workshop-';
const key = (process.env.DAYTONA_API_KEY ?? '').trim();
// Named after what is in the image, so that a changed test or README does not ask for a new one, and after its size.
const PARTS = ['Dockerfile', 'app.py', 'cutter.py', 'fetch_models.py', 'models.json', 'requirements.txt'];
const tree = execFileSync('git', ['ls-tree', 'HEAD', ...PARTS.map((f) => `workshop/${f}`)], { encoding: 'utf8' });
// The account allows 10 GiB in all, so with 5 two cutters can run. A cut takes up to 3.6 GB, and only for 12 megapixels.
const SIZE = { cpu: 4, memory: 5, disk: 6 };
const name = PREFIX + createHash('sha256').update(tree + JSON.stringify(SIZE)).digest('hex').slice(0, 8);
const notes = { when: new Date().toISOString(), snapshot: name, seconds: {} };
const api = daytona(key);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function timed(what, run) {
  const t = Date.now();
  const r = await run();
  notes.seconds[what] = Math.round((Date.now() - t) / 100) / 10;
  console.log(what, notes.seconds[what], 's');
  return r;
}

async function build() {
  const { Daytona } = createRequire(`${process.env.SDK_DIR}/`)('@daytona/sdk');
  const { Image } = createRequire(`${process.env.SDK_DIR}/`)('@daytona/sdk/v0');
  const { snapshot } = new Daytona({ apiKey: key }).v0;
  const all = (await snapshot.list(1, 100)).items.filter((s) => s.name.startsWith(PREFIX));
  const there = all.find((s) => s.name === name);
  if (there?.state === 'active') return (notes.built = 'was there already');
  if (there?.state === 'inactive') return (notes.built = 'woken up'), await snapshot.activate(there);
  // Left over from a build that failed: the name must be free again.
  if (there) {
    await snapshot.delete(there);
    await wait(10_000);
  }
  const tail = [];
  try {
    const s = await snapshot.create(
      {
        name,
        image: Image.fromDockerfile('workshop/Dockerfile'),
        resources: SIZE,
        regionId: 'us',
      },
      { onLogs: (l) => (tail.push(l), console.log(l)), timeout: 900 },
    );
    notes.built = 'new';
    notes.snapshotSizeGB = s.size;
  } catch (e) {
    notes.log = tail.slice(-15).join('\n').slice(-2000);
    throw e;
  }
  // The one before stays for a backend that still uses it; older ones only take up space.
  const old = all.filter((s) => s.name !== name).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  for (const s of old.slice(1)) await snapshot.delete(s);
}

/** Waits until the cutter answers and returns its door. */
async function healthy(id) {
  const end = Date.now() + 180_000;
  let last = '';
  while (Date.now() < end) {
    const w = await api.get(id);
    if (w.state === 'error' || w.state === 'gone') throw new Error(`the sandbox is ${w.state}`);
    if (w.state === 'started') {
      notes.seconds.started ??= Math.round((Date.now() - born) / 100) / 10;
      try {
        const door = await api.door(id, 8000);
        const r = await fetch(`${door.url}/health`, { headers: door.headers, signal: AbortSignal.timeout(10_000) });
        if (r.ok) return { door, health: await r.json() };
        last = `health says ${r.status}`;
      } catch (e) {
        last = e.name;
      }
    }
    await wait(300);
  }
  throw new Error(`not healthy after 180 s: ${last}`);
}

async function cut(door) {
  const things = JSON.parse(readFileSync('public/tables/breakfast/table.json', 'utf8')).things.map(({ id, box: b }) => ({
    id,
    box: [b.x, b.y, Math.min(1, b.x + b.w), Math.min(1, b.y + b.h)],
  }));
  const photo = readFileSync('public/tables/breakfast/photo.jpg').toString('base64');
  const t = Date.now();
  const r = await fetch(`${door.url}/cut`, {
    method: 'POST',
    headers: { ...door.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ photo, things }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) throw new Error(`cut says ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return { round: Date.now() - t, ...d.ms, clean: d.things.filter((x) => x.quality >= 0.5).length };
}

let id = null;
let born = 0;
try {
  await timed('build', build);
  born = Date.now();
  const box = await timed('create', () => api.create({ snapshot: name, label: LABEL, stopAfterMinutes: 5 }));
  id = box.id;
  let up = await timed('create to healthy', () => healthy(id));
  notes.health = up.health;
  notes.cuts = [];
  for (let i = 0; i < 3; i++) notes.cuts.push(await cut(up.door));
  // Two visitors at once: both have to fit into the account, and neither may slow the other down.
  const second = await timed('create the second', () => api.create({ snapshot: name, label: LABEL, stopAfterMinutes: 5 }));
  born = Date.now();
  const other = await timed('second to healthy', () => healthy(second.id));
  notes.bothAtOnce = await Promise.all([cut(up.door), cut(other.door)]);
  await api.remove(second.id);
  // The way it goes for the first visitor after a quiet hour.
  await fetch(`https://app.daytona.io/api/sandbox/${id}/stop`, { method: 'POST', headers: { Authorization: `Bearer ${key}` } });
  for (let i = 0; i < 100 && (await api.get(id)).state !== 'stopped'; i++) await wait(300);
  await wait(5000); // "stopping" counts as stopped, but cannot be started yet
  await timed('start again to healthy', async () => {
    await api.start(id);
    up = await healthy(id);
  });
  notes.cuts.push(await cut(up.door));
  notes.ok = true;
} catch (e) {
  notes.ok = false;
  notes.problem = String(e?.message ?? e).split(key || '\0').join('…').slice(0, 600);
  process.exitCode = 1;
} finally {
  for (const w of await api.list(LABEL).catch(() => [])) await api.remove(w.id).catch(() => {});
  if (id) await api.remove(id).catch(() => {});
  writeFileSync('workshop.json', JSON.stringify(notes, null, 2) + '\n');
  console.log(JSON.stringify(notes, null, 2));
}
