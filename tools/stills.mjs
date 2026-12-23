/**
 * Pictures of the stage without a visible browser, for looking at one's work.
 *
 *   node tools/stills.mjs <sheet> [--key value …] [--out file.jpg]
 *   node tools/stills.mjs faces
 *   node tools/stills.mjs bath meet --table /tmp/tables/desk --cast t3,t1,t6,t2
 *
 * `--table` is one of public/tables, or any folder with photo.jpg, empty.jpg and table.json: strangers' photos stay out of
 * the clone. `--cast` says who plays the parts, in the order of the play. `--slow 4` slows the processor down four times.
 *
 * The sheets are written in src/stage/dev/. Needs Playwright with Chromium, which is not a dependency of the app.
 */
import { createRequire } from 'node:module';
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const words = [];
const named = {};
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i] ?? '';
  else words.push(args[i]);
}
const sheet = words[0] ?? 'faces';
const out = resolve(named.out ?? `/tmp/stage/${words.join('-').replace(/[^\w.-]/g, '_') || sheet}.jpg`);

// A folder from outside of the clone is served under a name of its own.
const outside = named.table?.includes('/') ? resolve(named.table) : null;
if (outside) named.table = 'outside';
const strangers = {
  name: 'strangers-table',
  configureServer({ middlewares }) {
    middlewares.use('/tables/outside', (request, answer) => {
      const file = resolve(outside ?? '', basename(request.url.split('?')[0]));
      answer.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'image/jpeg');
      createReadStream(file).on('error', () => answer.writeHead(404).end()).pipe(answer);
    });
  },
};

const server = await createServer({
  root, plugins: [strangers], configFile: false, logLevel: 'error', server: { port: Number(named.port ?? 5181), hmr: false, watch: null },
  resolve: { alias: { '@shared': resolve(root, 'shared') } },
});
await server.listen();
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
let failed = false;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message, e.stack?.split('\n').slice(1, 4).join(' ')));
  page.on('console', (m) => {
    if (m.type() !== 'log' && m.type() !== 'debug' && !/GPU stall|swiftshader/i.test(m.text())) console.error(`${m.type()}:`, m.text().slice(0, 400));
    else if (m.type() === 'log') console.log(m.text());
  });
  await page.goto(`http://localhost:${server.config.server.port}/src/stage/dev/index.html?still`);
  await page.waitForSelector('body[data-ready=yes]', { timeout: 60_000 });
  if (named.slow) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(named.slow) });
  const url = await page.evaluate(([name, o]) => window.stills(name, o), [sheet, { words: words.slice(1).join(' '), ...named }]);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(out);
} catch (e) {
  console.error(String(e).slice(0, 1500));
  failed = true;
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
