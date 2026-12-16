import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const bar = (world) => world.page.locator('.owner-period-filter');

Then('the Overview period options should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom in that order', async function () {
  await expect(bar(this)).toBeVisible({ timeout: 20000 });
  expect(await bar(this).getByRole('button').allInnerTexts()).toEqual(['Last Month', 'Last Week', 'Yesterday', 'Today', 'This Week', 'This Month', 'This Year', 'Custom']);
});
Then('Today should be the chosen Overview period', async function () {
  await expect(bar(this).getByRole('button', { name: 'Today', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

When('I click the {string} banner on the Overview', async function (label) {
  await this.page.getByRole('link', { name: new RegExp(`^${label}:`) }).click();
});
Then('I should land on the {word} page', async function (page) {
  await expect(this.page).toHaveURL(new RegExp(`/${this.account.home.split('/')[1]}/${page}`), { timeout: 20000 });
});
Then('the {string} and {string} filters should both be selected', async function (first, second) {
  for (const name of [first, second]) {
    await expect(this.page.getByRole('button', { name: new RegExp(`^${name}`) }).first()).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
  }
});
Then('the {string} choice should be selected', async function (name) {
  await expect(this.page.getByRole('button', { name: new RegExp(`^${name}( \\d+)?$`) }).first()).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
});
Then('the stock status filter should read {string}', async function (text) {
  await expect(this.page.locator('select', { has: this.page.locator('option', { hasText: 'All Statuses' }) })).toHaveValue(text, { timeout: 20000 });
});
Then('the Orders period should be {string}', async function (label) {
  await expect(this.page.locator('.period-filter').getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
});

Then('the Admin Overview should have the same sections as the Owner Overview', async function () {
  await expect(this.page.locator('.owner-dashboard')).toBeVisible({ timeout: 20000 });
  await expect(this.page.locator('.owner-kpis > *')).toHaveCount(7);
  await expect(this.page.locator('.owner-period-filter')).toBeVisible();
});
