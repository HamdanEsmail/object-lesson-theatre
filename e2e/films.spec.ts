import { expect, test } from '@playwright/test';

/** Whoever has no table near them: one tap on the front page, and a finished film plays. */
test('a film from the front page: one tap, skipping, and a vote that ends by itself', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?rate=8');
  await page.getByRole('link', { name: 'Watch a film', exact: true }).click();
  await expect(page).toHaveURL(/\/s\/the-fall-guy/);
  // No second button: the tap was enough, for the sound as well.
  await expect(page.locator('.is-film')).toBeVisible({ timeout: 40_000 });

  const guess = page.getByRole('dialog', { name: 'The guess' });
  for (let i = 0; i < 12 && !(await guess.isVisible()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  await expect(guess).toBeVisible({ timeout: 60_000 });
  await guess.getByRole('button', { name: /Not always/ }).click();
  // Nobody presses "Show us the answer": when the time is up the film goes on.
  await expect(guess).toBeHidden({ timeout: 45_000 });
  await expect(page.getByText('guessed it: Somebody')).toBeVisible({ timeout: 90_000 });
  expect(problems).toEqual([]);
});

/** For somebody who was not at the table: half a minute as a file, made in the browser. */
test('the answer as a short film: made on the device, watched, saved, and the stage plays on', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/s/the-way-you-look-tonight?rate=8');
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await page.waitForTimeout(3000);
  await page.keyboard.press(' ');
  await page.getByRole('button', { name: 'Skip to the answer' }).click();

  const send = page.getByRole('button', { name: 'Send the answer as a short film' }), room = page.getByRole('dialog', { name: 'The short film' });
  // Whoever changes their mind leaves the stage as it was.
  await send.click();
  await expect(room.getByRole('heading', { name: 'Making your short film' })).toBeVisible();
  await room.getByRole('button', { name: 'Cancel' }).click();
  await expect(room).toBeHidden();
  await send.click();
  await expect(room.getByRole('heading', { name: 'Your short film is ready' })).toBeVisible({ timeout: 120_000 });
  const film = await room.locator('video').evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((go) => v.addEventListener('loadedmetadata', go, { once: true }));
    return { seconds: v.duration, wide: v.videoWidth, high: v.videoHeight };
  });
  expect(film).toMatchObject({ wide: 720, high: 1280 });
  expect(film.seconds).toBeGreaterThan(15);
  expect(film.seconds).toBeLessThan(31);
  const [file] = await Promise.all([page.waitForEvent('download'), room.getByRole('button', { name: 'Save it' }).click()]);
  expect(file.suggestedFilename()).toBe('The Way You Look Tonight.mp4');
  await room.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Play it again' }).click();
  await expect(page.locator('.is-film')).toBeVisible();
  await expect(page.locator('.caption')).not.toBeEmpty({ timeout: 60_000 });
  expect(problems).toEqual([]);
});

/** One screen for all, a phone for everybody. */
test('a class: the phones sit down before the curtain, vote, and learn the answer together with the film', async ({ page, browser, baseURL }) => {
  const shots = process.env.SHOTS, look = async (which: typeof page, name: string) => void (shots && (await which.screenshot({ path: `${shots}/class-${name}.jpg`, type: 'jpeg', quality: 80 })));
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('/shows?rate=8');
  await page.getByRole('link', { name: 'Play it for a class' }).first().click();
  const address = page.locator('.seats b').first();
  await expect(address).toHaveText(/\/v\/[a-z0-9]{6}$/, { timeout: 20_000 });
  const code = (await address.innerText()).split('/').at(-1)!;

  const phones = await Promise.all(['Aisha', 'Ben'].map(async (name) => {
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await phone.goto(`${baseURL}/v/${code}`);
    await phone.getByLabel('Your name').fill(name);
    return phone;
  }));
  const [aisha, ben] = phones as [typeof page, typeof page];
  await expect(page.getByText('2 phones are here')).toBeVisible();
  await aisha.getByRole('button', { name: /Not always/ }).click();
  await expect(page.getByText('1 has guessed already')).toBeVisible();
  await look(page, 'seats');
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await expect(page.locator('.is-film')).toBeVisible();

  const guess = page.getByRole('dialog', { name: 'The guess' });
  for (let i = 0; i < 12 && !(await guess.isVisible()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  await expect(guess).toBeVisible({ timeout: 60_000 });
  // Aisha's first guess counts by itself, Ben is still thinking.
  await expect(guess.getByText('Aisha')).toBeVisible();
  await expect(guess.getByText('1 still thinking')).toBeVisible();
  await look(page, 'vote');
  await ben.getByRole('button', { name: /heavier/ }).click();
  await expect(guess.getByText('Ben')).toBeVisible();
  await expect(guess.getByText('still thinking')).toHaveCount(0);
  await look(ben, 'phone');
  await guess.getByRole('button', { name: 'Show us the answer' }).click();
  await expect(ben.getByText('The vote is closed')).toBeVisible();
  await expect(aisha.getByRole('heading', { name: 'You knew it!' })).toBeVisible({ timeout: 90_000 });
  await expect(ben.getByRole('heading', { name: 'Fooled you!' })).toBeVisible();
  await expect(page.getByText('guessed it: Aisha')).toBeVisible({ timeout: 90_000 });
  await look(page, 'programme');
  if (shots) await page.pdf({ path: `${shots}/programme.pdf`, preferCSSPageSize: true });

  // The next class: a new vote, and nobody of the last one is on the screen.
  await page.getByRole('button', { name: 'Play it again' }).click();
  for (let i = 0; i < 12 && !(await guess.isVisible()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  await expect(guess).toBeVisible({ timeout: 60_000 });
  await expect(guess.getByText('Aisha')).toHaveCount(0);
  await expect(guess.locator('.guess-qr span')).toHaveText(/\/v\/[a-z0-9]{6}$/);
  await expect(guess.locator('.guess-qr span')).not.toContainText(code);
});
