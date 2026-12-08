import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Fully paid and approved, so it is one an order sheet can be started from.
Given('an invoice with two items is raised', async function () {
  const tag = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  // An order sheet is only started for a customer who has a profile.
  const made = await manager.post(`${API_URL}/oms/customers`, { data: { fullName: `Fixed Items ${tag}`, phone: `0813${tag}0`, email: `fixed.${tag}@example.com`, store: 'lekki' } });
  expect(made.ok(), JSON.stringify(await made.json().catch(() => ({})))).toBe(true);
  const response = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      recipientEmail: `fixed.${tag}@example.com`,
      store: 'lekki',
      customer: { name: `Fixed Items ${tag}`, phone: `0813${tag}0` },
      items: [
        { description: 'Two-piece suit', quantity: 1, rate: 60000, amount: 60000 },
        { description: 'Senator top', quantity: 1, rate: 30000, amount: 30000 },
      ],
      subtotal: 90000, balanceDue: 90000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', amountReceived: 90000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await response.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.invoiceNumber = body.data.invoiceNumber;
  await manager.dispose();
  const accountant = await this.api('Accountant');
  const approval = await accountant.patch(`${API_URL}/oms/invoices/${this.invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  expect(approval.status(), JSON.stringify(await approval.json().catch(() => ({})))).toBe(200);
  await accountant.dispose();
});

When('I start the order sheet for that invoice', async function () {
  await this.page.goto(this.rolePath('Order Sheet'));
  await this.page.waitForLoadState('networkidle');
  const picker = this.page.locator('label').filter({ hasText: 'Invoice Number' }).locator('select');
  await picker.selectOption(this.invoiceNumber);
});
Then('the order sheet should list {int} items', async function (count) {
  await expect(this.page.locator('.os-item-card'), `invoice ${this.invoiceNumber}; page: ${(await this.page.locator('main').innerText().catch(() => '')).slice(0, 400)}`).toHaveCount(count, { timeout: 15000 });
});
Then('there should be no Add more items button', async function () {
  await expect(this.page.locator('.os-item-card').first()).toBeVisible();
  await expect(this.page.getByRole('button', { name: /add more items/i })).toHaveCount(0);
});
Then('there should be an Add more items button', async function () {
  await expect(this.page.getByRole('button', { name: /add more items/i })).toBeVisible({ timeout: 15000 });
});
Then('there should be no Remove button on the items', async function () {
  await expect(this.page.locator('.os-item-remove')).toHaveCount(0);
});

// One order sheet to an invoice.
const sheetBody = (world, item) => ({
  invoiceNumber: world.invoiceNumber,
  orderSheet: { customer: world.fixedCustomer || 'Fixed Items', item, measurements: 'Chest 40', delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10) },
});
When('I open the order sheet picker page', async function () {
  await this.page.goto(this.rolePath('Order Sheet'));
  await this.page.waitForLoadState('networkidle');
});
Then('the invoice should be offered for an order sheet', async function () {
  const picker = this.page.locator('label').filter({ hasText: 'Invoice Number' }).locator('select');
  await expect(picker.locator(`option[value="${this.invoiceNumber}"]`)).toHaveCount(1, { timeout: 15000 });
});
Then('the invoice should not be offered for an order sheet', async function () {
  const picker = this.page.locator('label').filter({ hasText: 'Invoice Number' }).locator('select');
  await expect(picker).toBeVisible({ timeout: 15000 });
  await expect(picker.locator(`option[value="${this.invoiceNumber}"]`)).toHaveCount(0);
});
When('the Store Manager raises an order sheet for that invoice', async function () {
  const client = await this.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/tracking/order-sheet`, { data: sheetBody(this, 'First sheet') });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});
When('the Store Manager raises another order sheet for the same invoice', async function () {
  const client = await this.api('Store Manager');
  this.secondSheet = await client.post(`${API_URL}/oms/tracking/order-sheet`, { data: sheetBody(this, 'Second sheet') });
  this.secondSheetBody = await this.secondSheet.json().catch(() => ({}));
  await client.dispose();
});
Then('the second order sheet should be refused as already existing', async function () {
  expect(this.secondSheet.status(), JSON.stringify(this.secondSheetBody)).toBe(409);
  expect(this.secondSheetBody.message).toMatch(/already has an order sheet/i);
});
Then('the invoice should still hold the first order sheet', async function () {
  const client = await this.api('Owner');
  const list = await (await client.get(`${API_URL}/oms/invoices/sent/${encodeURIComponent(this.invoiceNumber)}`)).json();
  await client.dispose();
  expect(list.data.invoice.orderSheet.item).toBe('First sheet');
});

Then('the customer name, store, item and number of pieces should be read-only', async function () {
  const field = (label) => this.page.locator('label.os-field', { hasText: new RegExp(`^${label}`) });
  await expect(field('Customer Name').locator('input')).toBeDisabled({ timeout: 15000 });
  await expect(field('Store').locator('select')).toBeDisabled();
  await expect(this.page.locator('.os-item-card').first().locator('label.os-field', { hasText: /^Item \/ Garment/ }).locator('input')).toHaveAttribute('readonly', '');
  await expect(this.page.locator('.os-item-card').first().locator('label.os-field', { hasText: /^No\. of Pieces/ }).locator('input')).toHaveAttribute('readonly', '');
});
Then('the delivery date should still be editable', async function () {
  const delivery = this.page.locator('.os-item-card').first().locator('label.os-field', { hasText: /^Delivery Date/ }).locator('input');
  await expect(delivery).toBeEditable();
});
