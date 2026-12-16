import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const STAFF = /\/oms\/staff(\?|$)/;
const ORDER_LISTS = /\/oms\/invoices\/sent/;

Given('the staff list is slow to arrive', async function () {
  await this.page.route(STAFF, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await route.continue();
  });
});

Given('the staff list cannot be reached', async function () {
  this.staffBlocked = true;
  await this.page.route(STAFF, (route) => (this.staffBlocked ? route.abort() : route.continue()));
});

Given('the production jobs are slow to arrive', async function () {
  await this.page.route(ORDER_LISTS, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 6000));
    await route.continue();
  });
});

Then('the page should say {string}', { timeout: 30000 }, async function (text) {
  await expect(this.page.getByText(text, { exact: false }).first()).toBeVisible({ timeout: 20000 });
});

Then('the page should not say {string}', async function (text) {
  await expect(this.page.getByText(text, { exact: false })).toHaveCount(0);
});

Then('the tailors should appear in time', { timeout: 30000 }, async function () {
  await expect(this.page.getByText('Loading tailors…')).toHaveCount(0, { timeout: 20000 });
  await expect(this.page.locator('.os-page').getByText(/No tailors on the staff list yet|could not be loaded/)).toHaveCount(0);
});

Then('the page should offer to try again', { timeout: 30000 }, async function () {
  await expect(this.page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 20000 });
  await expect(this.page.getByText('No tailors on the staff list yet')).toHaveCount(0);
});

Then('the tailors should appear once the staff list can be reached and I try again', { timeout: 30000 }, async function () {
  this.staffBlocked = false;
  await this.page.getByRole('button', { name: 'Try again' }).click();
  await expect(this.page.getByRole('button', { name: 'Try again' })).toHaveCount(0, { timeout: 15000 });
  await expect(this.page.getByText(/could not be loaded/)).toHaveCount(0);
});

Then('the Production Priority Queue should say {string}', async function (text) {
  const panel = this.page.locator('.panel', { hasText: 'Priority Production Queue' }).first();
  await expect(panel.getByText(text, { exact: true })).toBeVisible({ timeout: 5000 });
});

Then('the Production Priority Queue should then list jobs or say there are none', { timeout: 30000 }, async function () {
  const panel = this.page.locator('.panel', { hasText: 'Priority Production Queue' }).first();
  await expect(panel.getByText('Loading…', { exact: true })).toHaveCount(0, { timeout: 20000 });
});

Given('I go to the Tailor List page without waiting for it', async function () {
  await this.page.goto(this.rolePath('Tailor List'));
});
