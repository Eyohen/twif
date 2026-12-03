import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const inDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const readSheet = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return invoices.find((invoice) => invoice.invoiceNumber === world.readyInvoice).orderSheet;
};

const assign = async (world, entry) => {
  const manager = await world.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/jobs/${world.readyInvoice}/assignments`, { data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name], ...entry }] } });
  const body = await response.json().catch(() => ({}));
  await manager.dispose();
  expect(response.status(), JSON.stringify(body)).toBe(200);
};

When("the Production Manager sets the tailor's due date {int} days from today", async function (days) {
  this.setDue = inDays(days);
  await assign(this, { tailorDueDate: this.setDue });
});
Then('the due date should be saved as asked', async function () {
  expect((await readSheet(this)).items[0].tailorDueDate).toBe(this.setDue);
});
Then("the customer's delivery date should be unchanged", async function () {
  const sheet = await readSheet(this);
  expect(sheet.delivery).toBe(inDays(14));
  expect(sheet.items[0].delivery).toBe(inDays(14));
});

When("the Production Manager gives the tailor's department {int} days and the other department {int} days", async function (mine, other) {
  await assign(this, { tailorDueDates: { [this.readyDepartments.mine]: inDays(mine), [this.readyDepartments.other]: inDays(other) } });
});
Then('both departments should keep their own dates', async function () {
  const dates = (await readSheet(this)).items[0].tailorDueDates;
  expect(dates[this.readyDepartments.mine]).toBe(inDays(30));
  expect(dates[this.readyDepartments.other]).toBe(inDays(20));
});
When('the Production Manager changes only the other department to {int} days', async function (days) {
  const current = (await readSheet(this)).items[0].tailorDueDates;
  await assign(this, { tailorDueDates: { ...current, [this.readyDepartments.other]: inDays(days) } });
});
Then("the tailor's department should still be {int} days from today", async function (days) {
  const dates = (await readSheet(this)).items[0].tailorDueDates;
  expect(dates[this.readyDepartments.mine]).toBe(inDays(days));
  expect(dates[this.readyDepartments.other]).toBe(inDays(25));
});
Then('the tailor should be shown a due date {int} days from today', async function (days) {
  await this.signInAs('Tailor');
  await this.page.goto(this.rolePath('My Tasks'));
  await this.page.waitForLoadState('networkidle');
  const wanted = new Date(`${inDays(days)}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const card = this.page.locator('.tailor-my-task-card', { hasText: this.readyCustomer });
  await expect(card).toContainText(`Due: ${wanted}`, { timeout: 20000 });
});

When('the Production Manager opens that job sheet', async function () {
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.readyInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.locator('.tailor-assign-due input[type="date"]').first()).toBeVisible({ timeout: 20000 });
});
Then('the tailor due date field should have no latest date', async function () {
  const inputs = this.page.locator('.tailor-assign-due input[type="date"]');
  const count = await inputs.count();
  expect(count, 'the assigned tailor has a due date field of their own').toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) expect(await inputs.nth(index).getAttribute('max')).toBeNull();
});

When('the tailor marks their department ready through the API', async function () {
  const tailor = await this.api('Tailor');
  const response = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await tailor.dispose();
});
Then('the job should read {string}', async function (text) {
  const card = this.page.locator('.tailor-my-task-card', { hasText: this.readyCustomer });
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('.task-performance')).toContainText(text, { timeout: 15000 });
});
