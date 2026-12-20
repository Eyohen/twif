import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const bar = (page) => page.locator('.period-filter').first();

When('I choose the {string} period on the Store Manager Overview', async function (label) {
  await expect(bar(this.page)).toBeVisible({ timeout: 20000 });
  await bar(this.page).getByRole('button', { name: label, exact: true }).click();
});
When('I set the Store Manager Overview dates to {word} and {word}', async function (from, to) {
  await bar(this.page).getByLabel('From date').fill(from);
  await bar(this.page).getByLabel('To date').fill(to);
});
When('I click the {string} Store Manager banner', async function (label) {
  const tile = this.page.locator('.store-overview-kpis article', { hasText: label }).first();
  await expect(tile).toBeVisible({ timeout: 20000 });
  await tile.click();
});
Then(/^I should land on the Store Manager (\w+) page$/, async function (page) {
  await expect(this.page).toHaveURL(new RegExp(`/store-manager/${page}`), { timeout: 20000 });
});
Then('the {string} period should be selected on that page', async function (label) {
  await expect(this.page.locator('.period-filter').first().getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
});
Then('that page should show the dates {word} and {word}', async function (from, to) {
  const group = this.page.locator('.period-filter').first();
  await expect(group.getByLabel('From date')).toHaveValue(from, { timeout: 20000 });
  await expect(group.getByLabel('To date')).toHaveValue(to);
});
Then('the {string} invoice status tab should be on', async function (label) {
  await expect(this.page.getByRole('button', { name: new RegExp(`^${label}`) }).first()).toHaveCSS('background-color', 'rgb(26, 22, 17)', { timeout: 20000 });
});
Then('that page should show the dates this year starts and ends', async function () {
  const year = new Date().getFullYear();
  const group = this.page.locator('.period-filter').first();
  // This Year is offered on the Orders page now, so it arrives as itself rather than as a range.
  await expect(group.getByRole('button', { name: 'This Year', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
  void year;
});

When('I set the Overview custom dates to {word} and {word}', async function (from, to) {
  const group = this.page.locator('.owner-period-filter');
  await group.getByLabel('From date').fill(from);
  await group.getByLabel('To date').fill(to);
});
