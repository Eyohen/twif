import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const TABS = ['Overview', 'Production', 'Tailor List', 'Tailor Performance', 'Tailor Target', 'Inventory', 'Notifications'];

async function everyTabVisible(page) {
  const nav = page.locator('aside nav');
  for (const label of TABS) await expect(nav.getByText(label, { exact: true })).toBeVisible();
  const scrolls = await nav.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  expect(scrolls, 'the main tab list has its own vertical scrollbar').toBe(false);
}

Then('every main tab should be visible without scrolling the tab list', async function () {
  await this.page.waitForLoadState('networkidle');
  await everyTabVisible(this.page);
});

When('I collapse the Shortcuts', async function () {
  await this.page.getByRole('button', { name: /shortcuts/i }).click();
});

Then('the shortcuts should be hidden and every main tab still visible', async function () {
  await expect(this.page.getByRole('button', { name: 'Active Jobs', exact: true })).toHaveCount(0);
  await everyTabVisible(this.page);
});

When('I expand the Shortcuts', async function () {
  await this.page.getByRole('button', { name: /shortcuts/i }).click();
});

Then('the shortcuts should be listed again', async function () {
  for (const label of ['Active Jobs', 'Assign Tailor', 'Fabric Allocation']) {
    await expect(this.page.locator('aside').getByText(label, { exact: true })).toBeAttached();
  }
});

Then('the Production Notes shortcut should not exist', async function () {
  await expect(this.page.locator('aside').getByText('Production Notes', { exact: true })).toHaveCount(0);
});

When('I click the {string} shortcut', async function (label) {
  await this.page.locator('aside .production-shortcuts-list').getByRole('button', { name: label }).click();
  await this.page.waitForLoadState('networkidle');
});

// The filter buttons mark the selected one, so what the board is showing can be
// read from the page instead of guessed from how it is painted.
Then('the Production board should be filtered to {string}', async function (label) {
  await expect(this.page).toHaveURL(/\/production-manager\/production$/);
  const selected = this.page.getByRole('button', { pressed: true }).filter({ hasText: label });
  await expect(selected).toHaveCount(1, { timeout: 15000 });
  await expect(this.page.getByRole('button', { pressed: true })).toHaveCount(1);
});

Then('every job listed should be {string}', async function (status) {
  const rows = this.page.locator('.prod-board-table tbody tr');
  await this.page.waitForTimeout(500);
  const texts = await rows.allInnerTexts();
  const jobs = texts.filter((text) => !/no (jobs|orders)/i.test(text));
  for (const text of jobs) expect(text, `a job outside the filter is listed: ${text}`).toContain(status);
});

Then('no finished job should be listed', async function () {
  await this.page.waitForTimeout(500);
  const texts = await this.page.locator('.prod-board-table tbody tr').allInnerTexts();
  for (const text of texts) expect(text, `a finished job is listed: ${text}`).not.toMatch(/ready for collection|completed/i);
});
