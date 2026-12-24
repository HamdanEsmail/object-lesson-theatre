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
