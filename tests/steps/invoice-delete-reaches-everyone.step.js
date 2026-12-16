import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

Given("the page clock is under the test's control", async function () {
  await this.page.clock.install();
});

Given('an unpaid invoice exists that nobody has approved', async function () {
  const stamp = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: `INVDL${stamp}`,
      customer: { name: `Delete Me ${stamp}`, phone: `0897${stamp}0` },
      items: [{ description: 'Shirt', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'unpaid', paymentMethod: 'transfer', skipEmail: true,
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.deleteInvoice = body.data.invoiceNumber;
  await manager.dispose();
});

Given('the invoice is listed for me', async function () {
  await expect(this.page.locator('tr, article', { hasText: this.deleteInvoice }).first()).toBeVisible({ timeout: 20000 });
});

When('the Owner deletes that invoice', async function () {
  const owner = await this.api('Owner');
  const response = await owner.delete(`${API_URL}/oms/invoices/${this.deleteInvoice}`);
  expect(response.ok(), await response.text()).toBe(true);
  await owner.dispose();
});

Then('the invoice should leave my list without my doing anything', { timeout: 100000 }, async function () {
  // The list is read again every five minutes; the clock is moved on rather
  // than the test waiting that long.
  await this.page.clock.runFor(5 * 60 * 1000 + 5000);
  await expect(this.page.locator('tr, article', { hasText: this.deleteInvoice })).toHaveCount(0, { timeout: 90000 });
});
