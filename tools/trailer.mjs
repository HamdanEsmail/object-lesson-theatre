/**
 * Films the short piece of a real show that plays on the front page, once for wide and once for upright screens.
 *
 *   node tools/trailer.mjs [wide|tall] [--check]      --check: one picture a second into /tmp/trailer, and no film
 *
 * What is in it stands in src/app/pages/cuts.ts. Needs ffmpeg, and Playwright with Chromium like tools/stills.mjs.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = { wide: [1200, 600], tall: [600, 760] }, RATE = 24;
const words = process.argv.slice(2), check = words.includes('--check'), wanted = Object.keys(SIZES).filter((s) => !words.some((w) => w in SIZES) || words.includes(s));

const server = await createServer({
  root, configFile: false, logLevel: 'error', server: { port: 5182, hmr: false, watch: null }, resolve: { alias: { '@shared': resolve(root, 'shared') } },
});
await server.listen();
const browser = await chromium.launch();
try {
  for (const size of wanted) {
    const [w, h] = SIZES[size], page = await browser.newPage(), to = `${root}/public/trailer/${size}.mp4`;
    page.on('pageerror', (e) => console.error('page:', e.message));
    await page.goto('http://localhost:5182/src/stage/dev/index.html?still');
    await page.waitForSelector('body[data-ready=yes]');
    const film = await page.evaluateHandle(([a, b]) => window.trailer(a, b), [w, h]), pictures = await film.evaluate((f) => f.pictures);
    const picture = async (i) => Buffer.from(await film.evaluate((f, n) => f.picture(n), i), 'base64');
    if (check) {
      mkdirSync('/tmp/trailer', { recursive: true });
      for (let i = 0; i < pictures; i += RATE) writeFileSync(`/tmp/trailer/${size}-${String(i / RATE).padStart(2, '0')}.jpg`, await picture(i));
      continue;
    }
    mkdirSync(dirname(to), { recursive: true });
    // slow preset, no sound; `faststart` lets it begin before all of it is here
    const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(RATE), '-i', '-', '-vf', `scale=${w}:${h}:flags=area`, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '31', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', to], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < pictures; i++) if (!ffmpeg.stdin.write(await picture(i))) await new Promise((go) => ffmpeg.stdin.once('drain', go));
    ffmpeg.stdin.end();
    await new Promise((done, failed) => ffmpeg.on('close', (code) => (code ? failed(new Error(`ffmpeg ${code}`)) : done())));
    console.log(size, `${pictures} pictures`, `${Math.round(statSync(to).size / 1000)} kB`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
