/**
 * Takes the pictures of the app that the demo film shows: a class of two phones and one big screen, for real.
 *
 *   node tools/demo/screens.mjs <folder> [address of the site]
 *
 * big-0 to big-2.png: the vote with nobody, one and two guesses in, and a hole where the stage is.
 * phone-a0 to phone-b2.png: each phone before its guess, after it, and when the answer is out. sheet.png: the programme.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder, site = 'https://aromatic-llama-220.convex.site'] = process.argv.slice(2);
if (!folder) throw new Error('Which folder?');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('page:', e.message));
  // The stage is drawn at normal size, only the pictures are taken larger: this way it stays quick without a graphics card.
  const cdp = await page.context().newCDPSession(page);
  const shot = async (name, clip, scale) => {
    await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...clip, scale } });
    writeFileSync(join(folder, name), Buffer.from(data, 'base64'));
  };
  const whole = { x: 0, y: 0, width: 1280, height: 720 };

  await page.goto(`${site}/shows?rate=8`);
  await page.getByRole('link', { name: 'Play it for a class' }).first().click();
  const address = page.locator('.seats b').first();
  await address.waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => /\/v\/\w{6}$/.test(document.querySelector('.seats b')?.textContent ?? ''));
  const code = (await address.innerText()).split('/').at(-1);
  const phones = await Promise.all([['a', 'Aisha'], ['b', 'Ben']].map(async ([key, name]) => {
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await phone.goto(`${site}/v/${code}`);
    await phone.getByLabel('Your name').fill(name);
    await phone.getByLabel('Your name').blur();
    return { phone, take: async (n) => (await phone.waitForTimeout(700), phone.screenshot({ path: join(folder, `phone-${key}${n}.png`) })) };
  }));
  const [a, b] = phones;
  await page.getByText('2 phones are here').waitFor();
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await page.locator('.is-film').waitFor({ timeout: 60_000 });
  const guess = page.getByRole('dialog', { name: 'The guess' });
  for (let i = 0; i < 20 && !(await guess.isVisible()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  await guess.waitFor({ timeout: 60_000 });
  await guess.getByText('2 still thinking').waitFor();
  await page.waitForTimeout(900);
  const hole = await page.addStyleTag({ content: 'html,body,#root,main,.velvet,.house,.screen,.is-guess .screen{background:transparent!important} canvas{visibility:hidden!important}' });
  for (const p of phones) await p.take(0);
  await shot('big-0.png', whole, 1.5);
  await a.phone.getByRole('button', { name: /Not always/ }).click();
  await guess.getByText('Aisha').waitFor();
  await a.take(1);
  await shot('big-1.png', whole, 1.5);
  await b.phone.getByRole('button', { name: /heavier/ }).click();
  await guess.getByText('Ben').waitFor();
  await b.take(1);
  await shot('big-2.png', whole, 1.5);
  // A computer without a graphics card is too busy with the stage to be clicked on in time.
  await guess.getByRole('button', { name: 'Show us the answer' }).evaluate((button) => button.click());
  await a.phone.getByRole('heading', { name: 'You knew it!' }).waitFor({ timeout: 240_000 });
  await b.phone.getByRole('heading', { name: 'Fooled you!' }).waitFor();
  for (const p of phones) await p.take(2);
  const programme = page.locator('article.sheet');
  for (let i = 0; i < 20 && !(await programme.isVisible()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  await page.getByText('guessed it: Aisha').waitFor({ timeout: 60_000 });
  await hole.evaluate((style) => style.remove());
  await page.waitForTimeout(1200);
  const box = await programme.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
  });
  await shot('sheet.png', box, 2);
  console.log('all pictures taken, room', code.length, 'letters');
} finally {
  await browser.close();
}
