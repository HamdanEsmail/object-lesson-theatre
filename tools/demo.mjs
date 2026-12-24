/**
 * Makes the demo film for the gallery out of our recorded films and of pictures of the live app.
 *
 *   node tools/demo.mjs <folder> check [shot …]      three pictures of every shot into <folder>/check
 *   node tools/demo.mjs <folder> pictures [shot …]   all pictures into <folder>/<shot>
 *   node tools/demo.mjs <folder> card <second …>     the picture for the gallery, with the first scene as it is in that second
 *   node tools/demo.mjs <folder> sound               its sound alone: <folder>/sound.wav
 *   node tools/demo.mjs <folder> film                sound and pictures together: <folder>/demo.mp4
 *
 * What is in it stands in tools/demo/shots.ts. <folder> holds the sound of every film, made by
 * `node tools/sound/mixdown.mjs show public/shows/<film> <folder>/<film>.wav untuned`, and pictures of the app: sheet.png
 * (the programme), and from tools/demo/screens.mjs big-0 to big-2.png (the vote without its stage) and phone-a0 to phone-b2.png.
 */
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [folder = '', what = 'check', ...only] = process.argv.slice(2);
if (!folder) throw new Error('Which folder?');
const outside = {
  name: 'outside',
  configureServer: ({ middlewares }) => void middlewares.use('/outside', (request, answer) => {
    createReadStream(join(resolve(folder), request.url.split('?')[0].replace(/[^\w.-]/g, ''))).on('error', () => answer.writeHead(404).end()).pipe(answer);
  }),
};
const server = await createServer({
  root, configFile: false, plugins: [outside], logLevel: 'error', server: { port: 0, hmr: false, watch: null }, resolve: { alias: { '@shared': resolve(root, 'shared') } },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.goto(`http://localhost:${server.httpServer.address().port}/tools/demo/index.html`);
  await page.waitForSelector('body[data-ready=yes]', { state: 'attached', timeout: 60_000 });
  const plan = await page.evaluate(() => window.plan()), { shots, rate } = plan;
  const count = (s) => Math.round(('card' in s ? s.long : s.to - s.from) * rate);
  const save = async (path, shot, i) => writeFileSync(path, Buffer.from(await page.evaluate(([a, b]) => window.picture(a, b), [shot, i]), 'base64'));
  if (what === 'card') {
    for (const second of only) writeFileSync(join(folder, `card-${second}.jpg`), Buffer.from(await page.evaluate((u) => window.card(u), Number(second)), 'base64'));
  } else if (what === 'film' || what === 'sound') {
    writeFileSync(join(folder, 'plan.json'), JSON.stringify({ ...plan, counts: shots.map(count) }));
    execFileSync('python3', [join(root, 'tools/demo/sound.py'), folder, join(root, 'public/sound')], { stdio: 'inherit' });
    if (what === 'film') {
      const list = shots.flatMap((s, n) => Array.from({ length: count(s) }, (_, i) => `file '${resolve(folder)}/${n}/${String(i).padStart(4, '0')}.jpg'\nduration ${1 / rate}`));
      writeFileSync(join(folder, 'list.txt'), list.join('\n'));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(folder, 'list.txt'), '-i', join(folder, 'sound.wav'), '-r', String(rate), '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', join(folder, 'demo.mp4')], { stdio: 'inherit' });
    }
  } else {
    for (const n of only.length ? only.map(Number) : shots.keys()) {
      const many = count(shots[n]), to = join(folder, what === 'check' ? 'check' : String(n));
      mkdirSync(to, { recursive: true });
      const began = Date.now();
      if (what === 'check') for (const k of [0.2, 0.55, 0.92]) await save(join(to, `${String(n).padStart(2, '0')}-${k}.jpg`), n, Math.floor(many * k));
      else for (let i = 0; i < many; i++) {
        const path = join(to, `${String(i).padStart(4, '0')}.jpg`);
        if (!existsSync(path)) await save(path, n, i);
      }
      console.log(`shot ${n}: ${((Date.now() - began) / 1000).toFixed(0)} s`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
