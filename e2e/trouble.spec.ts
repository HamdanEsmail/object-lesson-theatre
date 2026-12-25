import { type Page, expect, test } from '@playwright/test';

const without3D = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    return kind.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
  } as typeof real;
});

test('without 3D the play can be read aloud, vote and programme included', async ({ page }) => {
  await without3D(page);
  await page.goto('/s/the-big-soak');
  await expect(page.getByText('This browser cannot show our 3D stage.')).toBeVisible();
  await expect(page.getByText('Folds. Nasty.')).toBeVisible();
  await expect(page.getByText('Your nerves do it.')).toHaveCount(0);
  await page.getByRole('button', { name: /Somebody inside pulled/ }).click();
  await page.getByRole('button', { name: 'Read the programme' }).click();
  await expect(page.getByText('Your nerves do it.')).toBeVisible();
});

test('without 3D there is a dressing room to wait in, and then the actors speak their lines on paper', async ({ page }) => {
  await without3D(page);
  await page.goto('/new?rate=8');
  await page.getByText('Use our breakfast').click();
  await page.getByLabel('What do you want to know?').fill('Why do my fingers go wrinkly in the bath?');
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await expect(page.getByRole('heading', { name: 'While we dress: what do you think?' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('This browser cannot show our 3D stage.')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('list', { name: 'The actors' }).locator('.figure').first()).toBeVisible();

  // The voices go from line to line, wait for the vote, and go on after it.
  const spoken = page.locator('.read-line[aria-current]');
  await page.getByRole('button', { name: 'Hear the play' }).click();
  await expect(spoken).toHaveCount(1);
  const first = await spoken.innerText();
  await expect(spoken).not.toHaveText(first);
  const vote = page.getByRole('button', { name: /Somebody inside pulled/ });
  await expect(vote).toBeVisible({ timeout: 40_000 });
  const before = await page.locator('.read-line').count();
  await expect(page.locator('.read-line').nth(before - 1)).toHaveAttribute('aria-current', 'true', { timeout: 60_000 });
  await vote.click();
  await expect(page.locator('.read-line').nth(before)).toHaveAttribute('aria-current', 'true');
  await page.getByRole('button', { name: 'Quiet, please' }).click();
  await page.getByRole('button', { name: 'Read the programme' }).click({ timeout: 60_000 });
  await expect(page.getByText('Your nerves do it.')).toBeVisible();
});

test('an address without a show leads back to the front door', async ({ page }) => {
  await page.goto('/s/zzzzzz');
  await expect(page.getByRole('heading', { name: /This show is not here any more/ })).toBeVisible();
  await page.getByRole('link', { name: 'Go to the front door' }).click();
  await expect(page.getByRole('heading', { name: /Your table plays the answer/ })).toBeVisible();
});

test('an empty question is asked for, not sent', async ({ page }) => {
  await page.goto('/new');
  await page.getByText('Use our breakfast').click();
  await page.getByRole('button', { name: 'Raise the curtain' }).click();
  await expect(page.getByText('Ask the table something first.')).toBeVisible();
  await expect(page).toHaveURL(/\/new/);
});

test('a lost connection is said, and forgotten when it is back', async ({ page, context }) => {
  await page.goto('/new');
  await page.getByText('Use our breakfast').click();
  await context.setOffline(true);
  await expect(page.getByText('No connection. I keep trying.')).toBeVisible({ timeout: 8000 });
  await context.setOffline(false);
  await expect(page.getByText('No connection. I keep trying.')).toHaveCount(0);
});
