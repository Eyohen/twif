import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

When('the customer chooses {string} in the menu', async function (item) {
  await this.page.locator('.client-portal-nav nav a', { hasText: item }).click();
});
Then('{string} should be the highlighted menu item and Dashboard should not', async function (item) {
  const active = this.page.locator('.client-portal-nav nav a.active');
  await expect(active).toHaveCount(1);
  await expect(active).toContainText(item);
});
Then('the {string} section should be on screen and marked', async function (id) {
  const section = this.page.locator(`#${id}`).first();
  await expect(section).toBeInViewport({ timeout: 10000 });
  await expect(section).toHaveClass(/portal-section-flash/);
});
const invoiceRows = (world) => world.page.locator('.client-portal-triple article', { hasText: 'Invoices' }).locator('.client-list-row');
Then('no invoice should show NaN', async function () {
  await expect(invoiceRows(this).first()).toBeVisible({ timeout: 15000 });
  expect(await this.page.locator('.client-portal-workspace').innerText()).not.toMatch(/NaN/);
});
Then('every invoice should show an amount in naira', async function () {
  const rows = invoiceRows(this);
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) await expect(rows.nth(index)).toContainText(/₦\s?[\d,]+/);
});

import { Given } from '@cucumber/cucumber';
import { API_URL } from '../support/world.js';
Given('the customer has placed a newer order', async function () {
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      skipEmail: true, store: 'lekki',
      customer: { id: this.linkCustomerId, name: this.linkCustomer, phone: `0814${this.linkCustomer.slice(-6)}0`, email: `portal.${this.linkCustomer.slice(-6)}@example.com` },
      items: [{ description: 'Newer shirt', quantity: 1, rate: 20000, amount: 20000 }],
      subtotal: 20000, balanceDue: 20000, paymentStatus: 'unpaid', amountReceived: 0,
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.newerInvoice = body.data.invoiceNumber;
  await manager.dispose();
});
Then('Your Current Order should show the order from their link', async function () {
  const card = this.page.locator('.client-current-order');
  await expect(card).toContainText(this.linkInvoice);
  await expect(card).not.toContainText(this.newerInvoice);
});
Then('the order history should list both orders', async function () {
  const list = this.page.getByTestId('order-history-list');
  await expect(list).toContainText(this.linkInvoice);
  await expect(list).toContainText(this.newerInvoice);
});
