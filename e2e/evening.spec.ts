import { expect, test } from '@playwright/test';

const shots = process.env.SHOTS;

const EVENINGS = [
  {
    name: 'an upright phone, a detective case', size: { width: 390, height: 844 }, film: 'Detective case', question: 'Why do my fingers go wrinkly in the bath?',
    before: /The water soaked in/, right: /Somebody inside pulled/, wrong: /The soap dried/, answer: 'Your nerves do it.', steps: [/In water the nerves/, /The tight vessels/],
  },
  {
    name: 'a laptop, a soap opera', size: { width: 1200, height: 760 }, film: 'Soap opera', question: 'Why do onions make me cry?',
    before: /A faster cut/, right: /A sharper knife/, wrong: /An onion from the fridge/, answer: 'Inside an onion two substances are kept apart.', steps: [/In a whole onion cell/, /Together they make a gas/, /The gas irritates/],
  },
];

/** One family, one evening: photo, question, dressing room, film, vote on two phones, programme. */
for (const e of EVENINGS) test(`from the front page to the programme: ${e.name}`, async ({ page, browser, baseURL }) => {
  await page.setViewportSize(e.size);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  let n = 0;
  const look = async (name: string) => void (shots && (await page.screenshot({ path: `${shots}/${e.size.width}-${++n}-${name}.jpg`, type: 'jpeg', quality: 80 })));

  await page.goto('/?rate=8');
  await expect(page.getByRole('heading', { name: /Your table plays the answer/ })).toBeVisible();
  await look('front');
  await page.getByLabel('Take a photo of your table').setInputFiles('public/tables/breakfast/photo.jpg');

  await expect(page).toHaveURL(/\/new/);
  await page.getByLabel('What do you want to know?').fill(e.question);
  await expect(page.getByText('8 things here can act')).toBeVisible({ timeout: 20_000 });
  await look('new');
  await page.getByText(e.film).click();
  await page.getByRole('button', { name: 'Raise the curtain' }).click();

  await expect(page).toHaveURL(/\/s\/[a-z0-9]{6}/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'While we dress: what do you think?' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: e.before }).click();
  await look('dressing');
  await page.getByRole('button', { name: /Raise the curtain/ }).click({ timeout: 40_000 });
  await expect(page.locator('.is-film')).toBeVisible();

  // The film stops for the vote; somebody else votes on their own phone.
  await expect(page.getByRole('dialog', { name: 'The guess' })).toBeVisible({ timeout: 120_000 });
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await other.goto(`${baseURL}/v/${/\/s\/(\w+)/.exec(page.url())![1]}`);
  await other.getByLabel('Your name').fill('Grandma');
  await other.getByRole('button', { name: e.right }).click();
  await expect(page.locator('.guess').getByText('Grandma')).toBeVisible();
  await page.getByLabel('Who is guessing?').fill('Omar');
  await page.locator('.guess').getByRole('button', { name: e.wrong }).click();
  await expect(page.locator('.guess').getByText('Omar')).toBeVisible();
  await expect(other.getByRole('heading', { name: /You knew it|Fooled you/ })).toHaveCount(0);
  await look('guess');
  await page.getByRole('button', { name: 'Show us the answer' }).click();

  await expect(page.getByText(e.answer)).toBeVisible({ timeout: 150_000 });
  await expect(other.getByRole('heading', { name: 'You knew it!' })).toBeVisible();
  await expect(page.getByText('guessed it: Grandma')).toBeVisible();
  await look('programme');

  // "Now you explain it": the right order at the first try.
  for (const step of e.steps) await page.locator('.explain').getByRole('button', { name: step }).click();
  await expect(page.getByText('can explain it now')).toBeVisible();

  // The next question goes to the same table, without a new photo.
  await page.getByRole('button', { name: 'Ask the next one' }).click();
  await expect(page.getByText('8 things here can act')).toBeVisible();

  // Whoever does not want to wait for a day deletes photo and film at once, on every phone.
  await page.goBack();
  await page.getByRole('button', { name: 'Delete photo and film' }).click();
  await look('forget');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Your table plays the answer/ })).toBeVisible();
  await other.reload();
  await expect(other.getByRole('heading', { name: /I do not know this show/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('after a reload the same show waits for one tap', async ({ page }) => {
  await page.goto('/new');
  await page.getByText('Use our breakfast').click();
  await page.getByLabel('What do you want to know?').fill('Why do onions make me cry?');
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await expect(page).toHaveURL(/\/s\/[a-z0-9]{6}/);
  const address = page.url();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Raise the curtain' })).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(10_000); // longer than the countdown
  await expect(page.locator('.is-film')).toHaveCount(0);
  expect(page.url()).toBe(address);
});

test('a friend who opens the link gets the whole evening: film, own guess, programme', async ({ page, browser, baseURL }) => {
  await page.goto('/new');
  await page.getByText('Use our breakfast').click();
  await page.getByLabel('What do you want to know?').fill('Why do my fingers go wrinkly in the bath?');
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await expect(page).toHaveURL(/\/s\/[a-z0-9]{6}/);
  await expect(page.getByRole('button', { name: 'Raise the curtain' })).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(4000); // until the last scene is written
  const address = `${baseURL}/s/${/\/s\/(\w+)/.exec(page.url())![1]}?rate=8`;
  await page.close();

  const friend = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await friend.goto(address);
  await friend.getByRole('button', { name: 'Raise the curtain' }).click({ timeout: 40_000 });
  await friend.getByLabel('Who is guessing?').fill('Aunt Mona', { timeout: 120_000 });
  await friend.locator('.guess').getByRole('button', { name: /Somebody inside pulled/ }).click();
  await friend.getByRole('button', { name: 'Show us the answer' }).click();
  await expect(friend.getByText('Your nerves do it.')).toBeVisible({ timeout: 150_000 });
  await expect(friend.getByText('guessed it: Aunt Mona')).toBeVisible();
  await expect(friend.getByRole('button', { name: 'Ask your own table' })).toBeVisible();
});
