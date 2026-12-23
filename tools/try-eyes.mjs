// Shows the photos of eval/tables.json to Claude, has the things it names cut out at Daytona and keeps everything for the
// contact sheets that workshop/sheets.py draws. Runs in the workflow "Try the eyes". Costs about two cents a photo.
import Anthropic from '@anthropic-ai/sdk';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { daytona } from '../convex/partners/daytona.ts';

const LABEL = 'object-lesson-eyes';
const OUT = process.env.OUT ?? '/tmp/eyes';
const MOST_CALLS = 22; // a run of twenty photos and two second tries; all runs together may not go over 45
const PRICE = { in: 2, out: 10 }; // dollars for a million tokens, Sonnet 5.6
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const key = (process.env.DAYTONA_API_KEY ?? '').trim();
const hide = (e) => [key, (process.env.ANTHROPIC_API_KEY ?? '').trim()].reduce((s, k) => (k ? s.split(k).join('…') : s), String(e?.message ?? e)).slice(0, 300);

// The writer is TypeScript made for a bundler, so it is bundled.
mkdirSync(OUT, { recursive: true });
execFileSync(process.env.ESBUILD, ['writer/look.ts', 'writer/ask.ts', '--bundle', '--format=esm', '--outdir=/tmp/writer', '--out-extension:.js=.mjs']);
const { lookAsk } = await import('/tmp/writer/look.mjs');
const { requestOf } = await import('/tmp/writer/ask.mjs');

const claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY?.trim(), maxRetries: 0, timeout: 90_000 });
let calls = 0;
const total = { in: 0, out: 0 };

async function look(jpeg, table) {
  const ask = lookAsk({ jpeg: jpeg.toString('base64'), width: table.width, height: table.height });
  for (let again = 0; ; again++) {
    if (calls >= MOST_CALLS) throw new Error('no calls left');
    calls++;
    const t = Date.now();
    try {
      const r = await claude.messages.create(requestOf(ask));
      total.in += r.usage.input_tokens;
      total.out += r.usage.output_tokens;
      if (r.stop_reason !== 'end_turn') throw new Error(`stopped with ${r.stop_reason}`);
      const words = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      return { ms: Date.now() - t, tokens: [r.usage.input_tokens, r.usage.output_tokens], answer: JSON.parse(words), seen: ask.read(words) };
    } catch (e) {
      if (again || e instanceof Anthropic.BadRequestError || e instanceof Anthropic.AuthenticationError) throw e;
      await wait(3000);
    }
  }
}

async function open(api, snapshot) {
  const { id } = await api.create({ snapshot, label: LABEL, stopAfterMinutes: 10 });
  for (const end = Date.now() + 180_000; Date.now() < end; await wait(500)) {
    if ((await api.get(id)).state !== 'started') continue;
    try {
      const door = await api.door(id, 8000);
      if ((await fetch(`${door.url}/health`, { headers: door.headers, signal: AbortSignal.timeout(10_000) })).ok) return door;
    } catch {}
  }
  throw new Error('the cutter did not wake up');
}

async function cut(door, jpeg, things) {
  const t = Date.now();
  const r = await fetch(`${door.url}/cut`, {
    method: 'POST',
    headers: { ...door.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      photo: jpeg.toString('base64'),
      things: things.map(({ id, box: b }) => ({ id, box: [b.x, b.y, Math.min(1, b.x + b.w), Math.min(1, b.y + b.h)] })),
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(`cut says ${r.status}: ${d.error}`);
  return { ...d, round: Date.now() - t };
}

const api = daytona(key);
const only = (process.env.ONLY ?? '').split(' ').filter(Boolean);
const tables = JSON.parse(readFileSync('eval/tables.json', 'utf8')).filter((t) => !only.length || only.includes(t.id));
const { snapshot } = JSON.parse(execFileSync('git', ['show', 'origin/notes/workshop:workshop.json'], { encoding: 'utf8' }));
const results = [];
/** Only this tool uses the label, and never two at a time, so whatever carries it is left over. */
const tidy = async () => {
  for (const w of await api.list(LABEL)) await api.remove(w.id);
};
// The account allows one cutter at a time (10 GiB in all), so one that was left behind would keep ours from starting.
await tidy();
let door;
try {
  door = open(api, snapshot);
  door.catch(() => {}); // waited for below, after the first look
  let turn = Promise.resolve(); // the cutter takes one photo at a time
  const todo = [...tables];
  const worker = async () => {
    for (let table; (table = todo.shift()); ) {
      const row = { id: table.id };
      results.push(row);
      try {
        const res = await fetch(table.photo, { signal: AbortSignal.timeout(30_000) });
        const jpeg = Buffer.from(await res.arrayBuffer());
        if (!res.ok || jpeg[0] !== 0xff) throw new Error(`the photo says ${res.status}`);
        writeFileSync(`${OUT}/${table.id}.jpg`, jpeg);
        row.look = await look(jpeg, table);
        if (!row.look.seen.things.length) continue;
        const mine = turn.then(async () => cut(await door, jpeg, row.look.seen.things));
        turn = mine.catch(() => {});
        const { empty, ...rest } = await mine;
        writeFileSync(`${OUT}/${table.id}-empty.jpg`, Buffer.from(empty, 'base64'));
        row.cut = rest;
      } catch (e) {
        row.problem = hide(e);
      }
      const clean = row.cut?.things.filter((t) => t.quality >= 0.5).length ?? 0;
      console.log(table.id, row.look?.ms ?? '-', 'ms,', row.look?.seen.things.length ?? 0, 'named,', clean, 'clean', row.problem ?? '');
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
} finally {
  // When every photo fails at once, the sandbox is still being made here, and would outlive a list asked for too early.
  await door?.catch(() => {});
  await tidy().catch((e) => {
    console.log('the sandbox may still be there:', hide(e));
    process.exitCode = 1;
  });
  results.sort((a, b) => (a.id < b.id ? -1 : 1));
  const cents = Math.round((total.in * PRICE.in + total.out * PRICE.out) / 100) / 100;
  const clean = (r) => r.cut?.things.filter((t) => t.quality >= 0.5).length ?? 0;
  const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1] ?? null;
  const summary = {
    when: new Date().toISOString(), snapshot, calls, tokens: total, cents,
    fourOrMore: results.filter((r) => clean(r) >= 4).length, photos: results.length,
    lookMs: middle(results.flatMap((r) => (r.look ? [r.look.ms] : []))),
    cutMs: middle(results.flatMap((r) => (r.cut ? [r.cut.ms.total] : []))),
    roundMs: middle(results.flatMap((r) => (r.cut ? [r.cut.round] : []))),
  };
  writeFileSync(`${OUT}/eyes.json`, JSON.stringify({ summary, results }));
  console.log(JSON.stringify(summary, null, 2));
}
