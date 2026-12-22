import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

const readOrder = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice);
};

const post = async (world, role, path, data = {}) => {
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/jobs/${world.readyInvoice}/${path}`, { data });
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};

Given('a Ready order whose customer has no email address', async function () {
  await raiseOrder(this, { withOtherDepartment: false, noEmail: true });
  const tailor = await this.api('Tailor');
  const finished = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(finished.ok(), JSON.stringify(await finished.json().catch(() => ({})))).toBe(true);
  await tailor.dispose();
  const pm = await this.api('Production Manager');
  const ready = await pm.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(ready.ok(), JSON.stringify(await ready.json().catch(() => ({})))).toBe(true);
  await pm.dispose();
});

When('I open that order from the Orders page', async function () {
  await this.page.goto(`${this.rolePath('Orders')}?invoice=${this.readyInvoice}`);
  await expect(this.page.getByText('Order Details')).toBeVisible({ timeout: 20000 });
});

Then('I should see the Ready for Collection and Mark Collected buttons', async function () {
  const panel = this.page.getByTestId('collection-actions');
  await expect(panel.getByRole('button', { name: 'Ready for Collection' })).toBeVisible({ timeout: 15000 });
  await expect(panel.getByRole('button', { name: 'Mark Collected' })).toBeVisible();
});

When('I click Ready for Collection', async function () {
  await this.page.getByTestId('collection-actions').getByRole('button', { name: 'Ready for Collection' }).click();
  await expect(this.page.getByTestId('collection-actions').getByRole('status')).toBeVisible({ timeout: 15000 });
});

Then('the order should be on the collection to-do with who told the customer and when', async function () {
  const sheet = (await readOrder(this)).orderSheet;
  expect(sheet.status).toBe('Ready');
  expect(sheet.collectionNotifiedAt, 'no time was recorded').toBeTruthy();
  expect(sheet.collectionNotifiedBy).toBe('Bola');
  expect(sheet.collectionLog.map((entry) => entry.action)).toEqual(['Ready for Collection']);
  await expect(this.page.getByTestId('collection-actions')).toContainText('Customer told');
  await expect(this.page.getByTestId('collection-actions').getByRole('button', { name: 'Resend email' })).toBeVisible();
});

Then('the Overview should list the order on the collection to-do', async function () {
  await this.page.goto(this.rolePath('Overview'));
  const todo = this.page.getByRole('region', { name: 'Collection to-do' });
  await expect(todo).toContainText(this.readyInvoice, { timeout: 20000 });
  await expect(todo).toContainText('customer told');
  await this.page.goto(`${this.rolePath('Orders')}?invoice=${this.readyInvoice}`);
  await expect(this.page.getByText('Order Details')).toBeVisible({ timeout: 20000 });
});

When('I click Mark Collected', async function () {
  await this.page.getByTestId('collection-actions').getByRole('button', { name: 'Mark Collected' }).click();
  await expect(this.page.getByTestId('collection-actions')).toContainText('Collected', { timeout: 15000 });
});

Then('the order should read Collected and be off the collection to-do', async function () {
  const sheet = (await readOrder(this)).orderSheet;
  expect(sheet.status).toBe('Completed');
  expect(sheet.collectedAt).toBeTruthy();
  expect(sheet.collectedBy).toBe('Bola');
  expect(sheet.collectionLog.map((entry) => entry.action)).toEqual(['Ready for Collection', 'Collected']);
  await expect(this.page.getByTestId('collection-actions').getByRole('button')).toHaveCount(0);
  await this.page.goto(this.rolePath('Overview'));
  await expect(this.page.getByRole('region', { name: 'Collection to-do' })).not.toContainText(this.readyInvoice, { timeout: 20000 });
});

Then("the customer's own page should show the order as collected", async function () {
  const order = await readOrder(this);
  expect(order.orderStatus).toBe('Collected');
});

When('the Store Manager tells the customer the order is ready', async function () {
  const result = await post(this, 'Store Manager', 'ready-for-collection');
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('telling them again should be refused as already done', async function () {
  const result = await post(this, 'Store Manager', 'ready-for-collection');
  expect(result.status).toBe(409);
  expect(result.body.message).toMatch(/already told/i);
});

Then('resending should be allowed and logged', async function () {
  const result = await post(this, 'Store Manager', 'ready-for-collection', { resend: true });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
  expect(result.body.data.orderSheet.collectionLog.map((entry) => entry.action)).toEqual(['Ready for Collection', 'Resent']);
});

Then('I should see the Collection panel but no collection buttons', async function () {
  const panel = this.page.getByTestId('collection-actions');
  await expect(panel).toBeVisible({ timeout: 15000 });
  await expect(panel.getByRole('button')).toHaveCount(0);
});

Then(/^the (Production Manager|Accountant|Tailor|Inventory Manager) should be refused the collection actions$/, async function (role) {
  expect((await post(this, role, 'ready-for-collection')).status).toBe(403);
  expect((await post(this, role, 'collected')).status).toBe(403);
});

Then('collecting it should be refused until Production marks it Ready', async function () {
  const refused = await post(this, 'Store Manager', 'collected');
  expect(refused.status).toBe(409);
  const told = await post(this, 'Store Manager', 'ready-for-collection');
  expect(told.status).toBe(409);
});

When('I open that order from the Order Sheets page', async function () {
  await this.page.goto(this.rolePath('Order Sheets'));
  await this.page.getByPlaceholder(/Search by invoice number/i).fill(this.readyInvoice);
  const row = this.page.locator('.os-sheets-table tbody tr', { hasText: this.readyInvoice }).first();
  await expect(row).toBeVisible({ timeout: 30000 });
  await row.click();
  await expect(this.page.getByText('Order Sheet Details')).toBeVisible({ timeout: 20000 });
});

When('I open the Overview', async function () {
  await this.page.goto(this.rolePath('Overview'));
});
Then('the collection to-do should list the order as needing the customer told', async function () {
  const todo = this.page.getByRole('region', { name: 'Collection to-do' });
  await expect(todo).toContainText(this.readyInvoice, { timeout: 30000 });
  await expect(todo.locator('p', { hasText: this.readyInvoice })).toContainText('tell the customer it is ready');
  await expect(todo.locator('header strong')).toContainText(/To-do · \d+/);
});
Then('the collection to-do should list the order as told and waiting', async function () {
  const todo = this.page.getByRole('region', { name: 'Collection to-do' });
  await expect(todo.locator('p', { hasText: this.readyInvoice })).toContainText('customer told, waiting to collect', { timeout: 30000 });
});
Then('the Pending Actions should include the orders to collect', async function () {
  await expect(this.page.getByText('Orders to Collect', { exact: true })).toBeVisible({ timeout: 20000 });
});
Then('the activity log should show Ready for Collection by Bola with a time', async function () {
  const entry = this.page.getByTestId('collection-actions').locator('li', { hasText: 'Ready for Collection' });
  await expect(entry).toContainText('Bola');
  await expect(entry).toContainText(/\d{4}|\d{1,2}:\d{2}/);
});

Then('the order should be recorded as collected by {word}', async function (name) {
  const sheet = (await readOrder(this)).orderSheet;
  expect(sheet.status).toBe('Completed');
  expect(sheet.collectedBy).toBe(name);
  expect(sheet.collectionLog.map((entry) => `${entry.action} ${entry.by}`)).toEqual([`Ready for Collection ${name}`, `Collected ${name}`]);
});
