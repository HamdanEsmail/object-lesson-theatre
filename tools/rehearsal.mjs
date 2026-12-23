// Plays Claude, Firecrawl, AssemblyAI and Daytona on this machine, in the words of their real interfaces, so that the
// real backend can be tried from end to end without a key and without a cent:
//
//   node tools/rehearsal.mjs &
//   npx convex env set REHEARSAL_URL http://127.0.0.1:3415 && npx convex env set PARTNERS real
//   npx convex env set WORKSHOP_SNAPSHOT rehearsal && npx convex env set DAYTONA_API_KEY rehearsal
//   node tools/play-local.mjs photo soap
//
// SLOW=1 (the default) takes about as long as the real ones; TROUBLE=0.2 lets every fifth call fail.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { runnerImport } from 'vite';

const PORT = Number(process.env.PORT ?? 3415);
const slow = Number(process.env.SLOW ?? 1);
const trouble = Number(process.env.TROUBLE ?? 0);
const load = async (path) => (await runnerImport(path)).module;
const { bathSheet, bathScript } = await load('./shared/examples/bath.ts');
const { onionSheet, onionScript } = await load('./shared/examples/onion.ts');
const { inOrderOf, pagesOf } = await load('./convex/partners/fake.ts');
const table = JSON.parse(readFileSync('public/tables/breakfast/table.json', 'utf8'));
const empty = readFileSync('public/tables/breakfast/empty.jpg').toString('base64');
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000 * slow));
const calls = {};

/** What Claude would send, by what it is asked. Seconds as measured with the real ones. */
function claude(body) {
  const system = body.system[0].text;
  const user = body.messages[0].content.map((p) => p.text ?? '').join('\n');
  const sheet = /onion/i.test(user) ? onionSheet : bathSheet;
  if (system.startsWith('You choose actors')) {
    const things = table.things.map(({ name, look, material, box: b, up, cm }) => ({
      name, look, material, up, cm, whole: true, box: [b.x * 1600, b.y * 1200, (b.x + b.w) * 1600, (b.y + b.h) * 1200].map(Math.round),
    }));
    return ['look', 4, JSON.stringify({ verdict: 'good', place: 'a breakfast table', things })];
  }
  if (system.startsWith('Families ask')) {
    const question = /<question>\n([\s\S]*?)\n<\/question>/.exec(user)[1];
    return ['gate', 0.8, JSON.stringify({ verdict: 'ok', why: null, question, search: [question, question] })];
  }
  if (system.startsWith('Things on a family')) {
    return ['grumble', 2, JSON.stringify({ remarks: [{ thing: 't1', mood: 'tired', text: 'A question? Before my second tea bag?' }, { thing: 't5', mood: 'grumpy', text: 'Hm.' }] })];
  }
  if (system.startsWith('You prepare the answer sheet')) {
    const facts = sheet.facts.map((f) => ({ ...f, page: 1 }));
    return ['sheet', 9, JSON.stringify({ ...sheet, enough: true, facts, doubt: sheet.doubt && { text: sheet.doubt.text, fact: sheet.doubt.fact ?? null } })];
  }
  if (system.startsWith('You are the last one')) return ['check', 3, 'FINE'];
  if (system.startsWith('You cut pictures')) return ['draw', 4, '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="#c4622d"/></svg>'];
  return ['script', 9, inOrderOf(user, /soap opera/.test(user) ? onionScript : bathScript)];
}

const usage = { input_tokens: 3000, output_tokens: 900, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
async function answerClaude(res, body) {
  const [name, seconds, text] = claude(body);
  calls[name] = (calls[name] ?? 0) + 1;
  await wait(seconds);
  const message = { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } };
  if (!body.stream) return json(res, { ...message, content: [{ type: 'text', text }], stop_reason: 'end_turn', usage });
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  send('message_start', { message });
  send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (let i = 0; i < text.length; i += 24) {
    send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 24) } });
    await wait(0.08);
  }
  send('content_block_stop', { index: 0 });
  send('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage });
  send('message_stop', {});
  res.end();
}

const json = (res, data, status = 200) => (res.writeHead(status, { 'content-type': 'application/json' }), res.end(JSON.stringify(data)));

const boxes = new Map();
async function answer(req, res, path, body) {
  if (path.startsWith('/api.anthropic.com')) return answerClaude(res, JSON.parse(body));
  if (path.startsWith('/api.firecrawl.dev')) {
    const { query, url } = JSON.parse(body);
    if (url) {
      await wait(2);
      const page = [bathSheet, onionSheet].flatMap((sheet) => pagesOf(sheet, '')).find((p) => p.url === url);
      return json(res, { success: true, data: { markdown: page?.markdown, metadata: { title: page?.title, statusCode: 200 } } });
    }
    await wait(2);
    const web = pagesOf(/onion/i.test(query) ? onionSheet : bathSheet, query).map(({ url, title }) => ({ url, title, description: query }));
    return json(res, { success: true, data: { web }, creditsUsed: 2 });
  }
  if (path.startsWith('/tts.us.assemblyai.com')) {
    const { text } = JSON.parse(body);
    await wait(0.6);
    const ms = 450 + text.split(' ').length * 330;
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'x-tts-audio-duration-ms': String(ms) });
    return res.end(Buffer.alloc(ms * 8, 1));
  }
  if (path.startsWith('/sync.assemblyai.com')) return json(res, { text: 'Why do onions make me cry?' });
  if (path.startsWith('/app.daytona.io/api/sandbox')) {
    const [, id, what] = /\/sandbox(?:\/([^/?]+))?(?:\/([^?]+))?/.exec(path);
    if (req.method === 'POST' && !id) {
      const box = { id: `box-${boxes.size + 1}`, state: 'started', born: Date.now() };
      boxes.set(box.id, box);
      return json(res, box);
    }
    if (!id) return json(res, { items: [...boxes.values()], nextCursor: null });
    if (req.method === 'DELETE') return boxes.delete(id), json(res, {});
    if (what?.startsWith('ports')) return json(res, { url: `http://127.0.0.1:${PORT}/door/${id}`, token: 't' });
    return boxes.has(id) ? json(res, boxes.get(id)) : json(res, { message: 'not found' }, 404);
  }
  if (path.startsWith('/door/')) {
    const box = boxes.get(path.split('/')[2]);
    if (path.endsWith('/health')) return Date.now() - box.born > 6000 * slow ? json(res, { ok: true }) : json(res, {}, 502);
    const { things } = JSON.parse(body);
    await wait(8);
    return json(res, { things: things.map(({ id }) => table.things.find((t) => t.id === id)), empty, ms: {} });
  }
  json(res, { message: 'nobody lives here' }, 404);
}

createServer((req, res) => {
  const parts = [];
  req.on('data', (part) => parts.push(part));
  req.on('end', () => {
    const path = req.url;
    calls[path.split('/')[1]] = (calls[path.split('/')[1]] ?? 0) + 1;
    if (path === '/calls') return json(res, calls);
    if (Math.random() < trouble) return json(res, { type: 'error', error: { type: 'overloaded_error', message: 'busy' } }, 529);
    answer(req, res, path, Buffer.concat(parts).toString()).catch((e) => (console.error(path, e), res.destroy()));
  });
}).listen(PORT, '127.0.0.1', () => console.log(`rehearsal on http://127.0.0.1:${PORT}`));
