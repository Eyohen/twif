import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { raise } from './my-tasks-date-filter.step.js';

const dayFromNow = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const lookup = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return invoices.find((invoice) => invoice.customer === world.perfCustomer);
};

Given(/^the tailor has a task due (yesterday|tomorrow)$/, async function (when) {
  this.perfCustomer = await raise(this, `Perf${when}`, dayFromNow(when === 'yesterday' ? -1 : 1));
  const order = await lookup(this);
  this.perfInvoice = order.invoiceNumber;
  this.perfToken = order.trackingToken;
});

When('the tailor starts it and marks their department ready', async function () {
  const tailor = await this.api('Tailor');
  for (const status of ['In Progress', 'Ready']) {
    const response = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.perfToken}`, { data: { status } });
    expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  }
  await tailor.dispose();
});

When("the Production Manager confirms that task's order as ready", async function () {
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/tracking/order-sheet/${this.perfToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
});

When('the Production Manager scores the tailor {int} for that task', async function (score) {
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/jobs/${this.perfInvoice}/scores`, { data: { scores: [{ itemIndex: 0, tailor: ACCOUNTS.Tailor.name, score }] } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
});

const card = (world) => world.page.locator('.tailor-my-task-card', { hasText: world.perfCustomer });

Then('that task should read {string}', async function (text) {
  await expect(card(this)).toBeVisible({ timeout: 20000 });
  await expect(card(this).locator('.task-performance')).toContainText(text, { timeout: 15000 });
});
Then('that task should not read {string}', async function (text) {
  await expect(card(this)).toBeVisible({ timeout: 20000 });
  await expect(card(this).locator('.task-performance')).toHaveCount(0);
  expect(text).toBeTruthy();
});

When('the tailor starts it through the API', async function () {
  const tailor = await this.api('Tailor');
  const response = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.perfToken}`, { data: { status: 'In Progress' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await tailor.dispose();
});

Then('that task should show no On Time or Delayed status', async function () {
  await expect(card(this)).toBeVisible({ timeout: 20000 });
  await expect(card(this).locator('.task-timing')).toHaveCount(0);
});

When('the tailor marks that task ready on the page', async function () {
  await expect(card(this)).toBeVisible({ timeout: 20000 });
  await card(this).locator('.tailor-my-task-heading').click();
  await card(this).getByRole('button', { name: 'Mark Ready' }).click();
  await this.page.getByRole('button', { name: /Yes, Mark Ready/ }).click();
});

const colourOf = { green: 'rgb(42, 125, 79)', red: 'rgb(194, 69, 58)' };
Then('the status beside that task\'s Ready tag should read {string} in {word}', async function (status, colour) {
  // No reload: the page is left as it is after the tap.
  const tag = card(this).locator('.tailor-my-task-status-wrap .task-timing');
  await expect(tag).toHaveText(status, { timeout: 15000 });
  await expect(tag).toHaveCSS('color', colourOf[colour]);
  await expect(card(this).locator('.tailor-my-task-status')).toHaveText('Ready');
});

Then('the completed job should read {string} in {word} beside its completion date', async function (status, colour) {
  const row = this.page.locator('tbody tr', { hasText: this.perfCustomer });
  await expect(row).toBeVisible({ timeout: 20000 });
  const tag = row.locator('.task-timing');
  await expect(tag).toHaveText(status);
  await expect(tag).toHaveCSS('color', colourOf[colour]);
});
