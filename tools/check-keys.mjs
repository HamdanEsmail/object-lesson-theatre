// Asks each partner whether its key works and what it is allowed to do. Prints verdicts only, never a key or a part of one.
// Costs: one word from each of the three Claude models (well under a cent) and one short spoken sentence.
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const out = [];
const say = (line) => {
  out.push(line);
  console.log(line);
};
const env = (name) => (process.env[name] ?? '').trim();
const get = async (url, init = {}) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body, res };
};
const check = async (name, run) => {
  if (!env(name)) return say(`${name}: MISSING`);
  if (process.env[name] !== env(name)) say(`${name}: note, there is a space or line break around it`);
  try {
    await run(env(name));
  } catch (e) {
    say(`${name}: could not ask (${e.name})`);
  }
};

say(`checked ${new Date().toISOString()}`);

/** The shape of a text that should have been a key: only words that are no secret, everything else as a length. */
const shape = (text) =>
  text.replace(/[A-Za-z0-9_=+/]+/g, (w) =>
    /^(prod|dev|preview|project|CONVEX_DEPLOY_KEY=?|https?|convex|cloud|site|aromatic|llama|220|npx|deploy|github)$/.test(w) ? w : `<${w.length}>`,
  );

await check('CONVEX_DEPLOY_KEY', async (saved) => {
  // Copied from an address bar, the bar in the middle of the key arrives as %7C.
  const key = saved.replace(/%7c/i, '|');
  if (key !== saved) say('CONVEX_DEPLOY_KEY: saved with %7C instead of |, read as |');
  const [head] = key.split('|');
  if (!key.includes('|')) say(`CONVEX_DEPLOY_KEY: does not look like a deploy key, its shape is ${shape(key)}`);
  say(`CONVEX_DEPLOY_KEY: is for ${/^(prod|dev|preview|project):[a-z0-9:-]*$/i.test(head) ? (head.includes('aromatic-llama-220') ? 'the right project (production)' : 'ANOTHER deployment') : 'an unknown place'}`);
  const r = await get('https://aromatic-llama-220.convex.cloud/api/query', {
    method: 'POST',
    headers: { Authorization: `Convex ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: '_system/cli/convexUrl:cloudUrl', format: 'convex_encoded_json', args: [{}] }),
  });
  say(`CONVEX_DEPLOY_KEY: ${r.status === 200 && r.body?.status === 'success' ? 'works' : `REFUSED (${r.status} ${r.body?.code ?? r.body?.status ?? ''})`}`);
});

await check('DAYTONA_API_KEY', async (key) => {
  const headers = { Authorization: `Bearer ${key}` };
  const api = 'https://app.daytona.io/api';
  const me = await get(`${api}/api-keys/current`, { headers });
  say(`DAYTONA_API_KEY: ${me.status === 200 ? 'works' : `REFUSED (${me.status})`}; may: ${(me.body?.permissions ?? []).join(', ') || 'unknown'}; expires: ${me.body?.expiresAt ?? 'never'}`);
  const boxes = await get(`${api}/sandbox`, { headers });
  say(`DAYTONA_API_KEY: list of sandboxes ${boxes.status}`);
  const snaps = await get(`${api}/snapshots`, { headers });
  say(`DAYTONA_API_KEY: list of snapshots ${snaps.status}`);
  const orgs = await get(`${api}/organizations`, { headers });
  const list = Array.isArray(orgs.body) ? orgs.body : [];
  say(`DAYTONA_API_KEY: default region ${list.map((o) => o.defaultRegionId ?? 'NOT SET').join(', ') || `unknown (${orgs.status})`}`);
});

await check('ANTHROPIC_API_KEY', async (key) => {
  const headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
  const models = await get('https://api.anthropic.com/v1/models?limit=100', { headers });
  say(`ANTHROPIC_API_KEY: ${models.status === 200 ? 'works' : `REFUSED (${models.status}: ${models.body?.error?.message ?? ''})`}`);
  for (const model of ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6']) {
    const r = await get('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, max_tokens: 200, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Say yes.' }] }),
    });
    say(`ANTHROPIC_API_KEY: ${model} ${r.status === 200 ? `answers (${r.body.usage.input_tokens} in, ${r.body.usage.output_tokens} out)` : `says ${r.status}: ${r.body?.error?.message ?? ''}`}`);
  }
});

await check('FIRECRAWL_API_KEY', async (key) => {
  const r = await get('https://api.firecrawl.dev/v2/team/credit-usage', { headers: { Authorization: `Bearer ${key}` } });
  const d = r.body?.data ?? {};
  say(`FIRECRAWL_API_KEY: ${r.status === 200 ? 'works' : `REFUSED (${r.status})`}; credits left ${d.remainingCredits ?? d.remaining_credits ?? 'unknown'} of ${d.planCredits ?? d.plan_credits ?? 'unknown'}`);
});

await check('ASSEMBLYAI_API_KEY', async (key) => {
  const r = await get('https://api.assemblyai.com/v2/transcript?limit=1', { headers: { Authorization: key } });
  say(`ASSEMBLYAI_API_KEY: ${r.status === 200 ? 'works' : `REFUSED (${r.status})`} (hearing)`);
  const t0 = Date.now();
  const s = await fetch('https://tts.us.assemblyai.com/v1/speech', {
    method: 'POST',
    headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Who turned on the light? I was brewing!', language: 'english', encoding: 'mp3', stream: false }),
  });
  const bytes = (await s.arrayBuffer()).byteLength;
  say(`ASSEMBLYAI_API_KEY: ${s.status === 200 ? `speaks (${s.headers.get('X-TTS-Audio-Duration-Ms')} ms of speech in ${Date.now() - t0} ms, ${bytes} bytes)` : `speaking REFUSED (${s.status})`}`);
});

// The one without a key: does it find the right articles for a question the way children ask it?
await build({ entryPoints: ['convex/partners/wikipedia.ts'], bundle: true, format: 'esm', outfile: '/tmp/wikipedia.mjs', logLevel: 'error' });
const { encyclopedia } = await import('/tmp/wikipedia.mjs');
for (const question of [['why leap years are needed', 'leap year tropical year calendar drift'], ['why blowing puts out a candle but feeds a campfire', 'flame blowout airflow combustion oxygen'], ['why adults cannot remember being a baby', 'childhood amnesia hippocampus memory']]) {
  const t0 = Date.now(), pages = await encyclopedia(question).catch((e) => say(`Wikipedia: ${e.message}`));
  if (pages) say(`Wikipedia: ${Date.now() - t0} ms for "${question[0]}": ${pages.map((p) => `${p.title} (${p.markdown.length})`).join(', ')}`);
}

writeFileSync('key-check.txt', out.join('\n') + '\n');
