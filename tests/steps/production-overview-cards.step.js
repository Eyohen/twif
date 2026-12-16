import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

When('I click the {} card on the Production Overview', async function (label) {
  const card = this.page.locator('button.stat.is-link', { hasText: label }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('strong')).not.toHaveText('', { timeout: 20000 });
  this.cardCount = Number((await card.locator('strong').innerText()).trim());
  this.cardLabel = label;
  await card.click();
});

Then(/^I should be on the Production page with (.+) applied$/, async function (filter) {
  await expect(this.page).toHaveURL(/\/production-manager\/production/, { timeout: 15000 });
  if (/Active jobs|Due in 7 days/.test(filter)) {
    await expect(this.page.getByTestId('board-filter-chip')).toBeVisible({ timeout: 15000 });
    await expect(this.page.getByTestId('board-filter-chip')).toContainText(/Ready to Assign, Assigned and In Progress|In Progress, due in the next 7 days/);
  } else {
    const tab = /Ready to Assign/.test(filter) ? 'Ready to Assign' : 'Ready for Collection';
    await expect(this.page.locator('nav button[aria-pressed="true"]', { hasText: new RegExp(`^${tab}`) })).toHaveCount(1, { timeout: 15000 });
  }
});

Then('the Production list should hold the same number of jobs as the card showed', async function () {
  await this.page.waitForLoadState('networkidle');
  // The footer states how many jobs match the filter in use.
  const footer = this.page.locator('.os-desktop-table').locator('xpath=following::*[contains(text(), "of")][1]');
  const text = await this.page.getByText(/Showing \d+/).first().innerText().catch(() => '');
  const total = Number((text.match(/of\s+(\d+)/) || [])[1] ?? NaN);
  if (Number.isNaN(total)) {
    // No footer when the list is empty.
    expect(this.cardCount).toBe(0);
  } else {
    expect(total).toBe(this.cardCount);
  }
  void footer;
});

const inProgressDueIn = async (world, days) => {
  await raiseOrder(world, { withOtherDepartment: false });
  const client = await world.api('Owner');
  const due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.readyToken}`, { data: { delivery: due } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
  return world.readyInvoice;
};

Given('an order in progress due in {int} days', async function (days) {
  const invoice = await inProgressDueIn(this, days);
  if (days === 3) this.soonInvoice = invoice; else this.laterInvoice = invoice;
});

Then('the Due in 7 days card should include the first order and not the second', async function () {
  const card = this.page.locator('button.stat.is-link', { hasText: 'Due in 7 days' }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
  const before = Number((await card.locator('strong').innerText()).trim());
  expect(before).toBeGreaterThanOrEqual(1);
  await card.click();
  await expect(this.page.getByTestId('board-filter-chip')).toBeVisible({ timeout: 15000 });
  await this.page.getByPlaceholder(/search/i).first().fill(this.soonInvoice);
  await expect(this.page.getByText(this.soonInvoice).first()).toBeVisible({ timeout: 15000 });
  await this.page.getByPlaceholder(/search/i).first().fill(this.laterInvoice);
  await expect(this.page.getByText(this.laterInvoice)).toHaveCount(0, { timeout: 10000 });
});
