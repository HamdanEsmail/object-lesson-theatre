/**
 * A whole film as sound: the cues of the real stage, the real desk, real mp3 files, recorded in a browser in real time.
 *
 *   node tools/sound/mixdown.mjs lines bath > lines.json              what testvoices.py has to speak
 *   node tools/sound/mixdown.mjs bath <folder with clips> <out.wav>   a model play with test voices
 *   node tools/sound/mixdown.mjs show <folder of a show> <out.wav>    a show of the app with its own voices
 *   … plain                                                           without costumes
 *   … untuned [scene …]                                               without music, and only these scenes
 */
import { createReadStream, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [what, folder, out, how, ...only] = process.argv.slice(2);
const outside = {
  name: 'clips',
  configureServer({ middlewares }) {
    middlewares.use('/outside', (request, answer) => {
      const path = normalize(decodeURIComponent(request.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
      answer.setHeader('Content-Type', path.endsWith('.json') ? 'application/json' : 'audio/mpeg');
      createReadStream(join(resolve(folder), path)).on('error', () => answer.writeHead(404).end()).pipe(answer);
    });
  },
};
const server = await createServer({
  root, configFile: false, plugins: [outside], logLevel: 'error', server: { port: 0, hmr: false, watch: null }, resolve: { alias: { '@shared': resolve(root, 'shared') } },
});
await server.listen();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.goto(`http://localhost:${server.httpServer.address().port}/tools/sound/mix/index.html`);
  await page.waitForSelector('body[data-ready=yes]', { state: 'attached', timeout: 60_000 });
  if (what === 'lines') {
    console.log(JSON.stringify(await page.evaluate((name) => window.lines(name), folder), null, 1));
  } else {
    const o = { ...(what === 'show' ? { show: '/outside/show.json' } : { model: what }), clips: '/outside/', dressed: how !== 'plain', tunes: how !== 'untuned', only };
    const { samples, rate, log } = await page.evaluate((o) => window.perform(o), o);
    const x = Buffer.from(samples, 'base64'), head = Buffer.alloc(44);
    head.write('RIFF', 0), head.writeUInt32LE(36 + x.length, 4), head.write('WAVEfmt ', 8), head.writeUInt32LE(16, 16), head.writeUInt16LE(1, 20), head.writeUInt16LE(2, 22);
    head.writeUInt32LE(rate, 24), head.writeUInt32LE(rate * 4, 28), head.writeUInt16LE(4, 32), head.writeUInt16LE(16, 34), head.write('data', 36), head.writeUInt32LE(x.length, 40);
    writeFileSync(out, Buffer.concat([head, x]));
    writeFileSync(`${out}.txt`, log.join('\n'));
    console.log(`${out}: ${(x.length / rate / 4).toFixed(1)} s`);
  }
} finally {
  await browser.close();
  await server.close();
}
