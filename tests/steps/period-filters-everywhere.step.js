import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const bar = (world) => world.page.locator('[aria-label="Time period"]').first();

Then('the time filter should offer Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year and Custom in that order', async function () {
  await expect(bar(this)).toBeVisible({ timeout: 20000 });
  const labels = (await bar(this).getByRole('button').allInnerTexts()).filter((text) => text !== 'All Time');
  expect(labels).toEqual(['Last Month', 'Last Week', 'Yesterday', 'Today', 'This Week', 'This Month', 'This Year', 'Custom']);
});

Then('Today should be chosen in the time filter', async function () {
  await expect(bar(this).getByRole('button', { name: 'Today', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
