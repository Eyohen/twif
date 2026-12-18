import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

Given('a second approved order is finished the same way', async function () {
  this.firstFinished = { invoice: this.readyInvoice, customer: this.readyCustomer };
  await raiseOrder(this, { withOtherDepartment: false });
  const tailor = await this.api('Tailor');
  await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  await tailor.dispose();
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
});

const figures = async (page) => {
  await expect(page.locator('.target-card strong')).toBeVisible({ timeout: 20000 });
  // Wait for the list to have loaded: the KPI reads … until it has.
  await expect(page.locator('.os-kpi-row').first().locator('strong').first()).not.toHaveText('…', { timeout: 20000 });
  const banner = Number((await page.locator('.target-card strong').innerText()).split('/')[0]);
  const kpi = Number(await page.locator('.os-kpi-row').first().locator('strong').first().innerText());
  const badge = Number(await page.locator('.os-card-head', { hasText: 'Jobs completed' }).locator('span').last().innerText());
  // The list has a row for each order; what it adds up to is the pieces on them.
  const items = await page.locator('.os-card', { hasText: 'Jobs completed' }).locator('tbody tr td:nth-child(3)').allInnerTexts();
  const rows = items.flatMap((cell) => cell.split(', ')).reduce((sum, part) => sum + Number(part.match(/\((\d+) of \d+ pieces/)?.[1] || 1), 0);
  const chart = Number(await page.locator('div', { hasText: /^Week shown/ }).last().locator('strong').innerText());
  return { banner, kpi, badge, rows, chart };
};

Then('the Weekly Target banner, the Jobs Completed figure, the list and the Weekly Performance chart should all show the same count', async function () {
  await expect(async () => {
    const seen = await figures(this.page);
    this.counts = seen;
    expect(new Set(Object.values(seen)).size, JSON.stringify(seen)).toBe(1);
  }).toPass({ timeout: 25000 });
});

Then('that count should include both orders finished this week', async function () {
  expect(this.counts.banner).toBeGreaterThanOrEqual(2);
  const list = this.page.locator('.os-card', { hasText: 'Jobs completed' });
  await expect(list).toContainText(this.firstFinished.customer);
  await expect(list).toContainText(this.readyCustomer);
});

When("I note the Weekly Target count", async function () {
  this.beforeScore = await figures(this.page);
});

When('the Production Manager scores the tailor for that finished order', async function () {
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/scores`, { data: { scores: [{ itemIndex: 0, tailor: ACCOUNTS.Tailor.name, score: 7 }] } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
});
