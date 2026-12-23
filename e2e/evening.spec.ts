import { expect, test } from '@playwright/test';

const shots = process.env.SHOTS;

/** One family, one evening: photo, question, dressing room, film, vote on two phones, programme. */
test('from the front page to the programme', async ({ page, browser, baseURL }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  let n = 0;
  const look = async (name: string) => void (shots && (await page.screenshot({ path: `${shots}/${++n}-${name}.jpg`, type: 'jpeg', quality: 80 })));

  await page.goto('/?rate=8');
  await expect(page.getByRole('heading', { name: /Your table plays the answer/ })).toBeVisible();
  await look('front');
  await page.getByLabel('Take a photo of your table').setInputFiles('public/tables/breakfast/photo.jpg');

  await expect(page).toHaveURL(/\/new/);
  await page.getByLabel('What do you want to know?').fill('Why do my fingers go wrinkly in the bath?');
  await expect(page.getByText('8 things here can act')).toBeVisible({ timeout: 20_000 });
  await look('new');
  await page.getByText('Detective case').click();
  await page.getByRole('button', { name: 'Raise the curtain' }).click();

  await expect(page).toHaveURL(/\/s\/[a-z0-9]{6}/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'While we dress: what do you think?' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /The water soaked in/ }).click();
  await look('dressing');
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole('button', { name: /Raise the curtain/ }).click({ timeout: 40_000 });
  await expect(page.locator('.is-film')).toBeVisible();

  // The film stops for the vote; somebody else votes on their own phone.
  await expect(page.getByRole('dialog', { name: 'The guess' })).toBeVisible({ timeout: 120_000 });
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await other.goto(`${baseURL}/v/${/\/s\/(\w+)/.exec(page.url())![1]}`);
  await other.getByLabel('Your name').fill('Grandma');
  await other.getByRole('button', { name: /Somebody inside pulled/ }).click();
  await expect(page.locator('.guess').getByText('Grandma')).toBeVisible();
  await page.getByLabel('Who is guessing?').fill('Omar');
  await page.locator('.guess').getByRole('button', { name: /The soap dried/ }).click();
  await expect(page.locator('.guess').getByText('Omar')).toBeVisible();
  await look('guess');
  await page.getByRole('button', { name: 'Show us the answer' }).click();

  const answer = page.getByText('Your nerves do it.');
  await expect(answer).toBeVisible({ timeout: 150_000 });
  await expect(other.getByRole('heading', { name: 'You knew it!' })).toBeVisible();
  await expect(page.getByText('guessed it: Grandma')).toBeVisible();
  await look('programme');

  // "Now you explain it": the right order at the first try.
  await page.locator('.explain').getByRole('button', { name: /In water the nerves/ }).click();
  await page.locator('.explain').getByRole('button', { name: /The tight vessels/ }).click();
  await expect(page.getByText('can explain it now')).toBeVisible();
  expect(problems).toEqual([]);
});
