import { expect, test } from '@playwright/test';

test('without 3D the play can be read aloud, vote and programme included', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  await page.goto('/s/the-big-soak');
  await expect(page.getByText('This browser cannot show our 3D stage.')).toBeVisible();
  await expect(page.getByText('Folds. Nasty.')).toBeVisible();
  await expect(page.getByText('Your nerves do it.')).toHaveCount(0);
  await page.getByRole('button', { name: /Somebody inside pulled/ }).click();
  await page.getByRole('button', { name: 'Read the programme' }).click();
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
