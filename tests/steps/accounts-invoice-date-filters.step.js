import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an invoice was raised just now', async function () {
  const stamp = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: `INVDF${stamp}`,
      customer: { name: `Dated Filter ${stamp}`, email: `df.${stamp}@twif.test`, phone: `0881${stamp}0` },
      items: [{ description: 'Filter suit', quantity: 1, rate: 40000, amount: 40000 }],
      subtotal: 40000, balanceDue: 40000, paymentStatus: 'partial_paid', paymentMethod: 'transfer',
      recipientEmail: `df.${stamp}@twif.test`, amountReceived: 10000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.filterInvoice = body.data.invoiceNumber;
  await manager.dispose();
});

Then('the date filters should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, All Time and Custom', async function () {
  const group = this.page.getByRole('group', { name: 'Time period' });
  await expect(group).toBeVisible({ timeout: 20000 });
  const labels = await group.getByRole('button').allInnerTexts();
  expect(labels).toEqual(['Last Month', 'Last Week', 'Yesterday', 'Today', 'This Week', 'This Month', 'This Year', 'All Time', 'Custom']);
});

When('I choose the {string} date filter on Invoices', async function (label) {
  await this.page.getByRole('group', { name: 'Time period' }).getByRole('button', { name: label, exact: true }).click();
  await this.page.waitForTimeout(300);
});

When('I set the invoice range from {string} to {string}', async function (from, to) {
  await this.page.getByLabel('To date').fill(to);
  await this.page.getByLabel('From date').fill(from);
  await this.page.waitForTimeout(300);
});

When('I set the invoice range to run from the start of this year to today', async function () {
  const year = new Date().getFullYear();
  await this.page.getByLabel('From date').fill(`${year}-01-01`);
  await this.page.waitForTimeout(300);
});

const search = async (world) => {
  await world.page.getByPlaceholder('Search invoice or customer...').fill(world.filterInvoice);
  await world.page.waitForTimeout(400);
};

Then('the invoice raised just now should be listed', async function () {
  await search(this);
  await expect(this.page.locator('.accounts-invoice-table tr', { hasText: this.filterInvoice }).first()).toBeVisible({ timeout: 15000 });
});
Then('the invoice raised just now should not be listed', async function () {
  await search(this);
  await expect(this.page.locator('.accounts-invoice-table tr', { hasText: this.filterInvoice })).toHaveCount(0);
});
Then('the All Invoices count should be zero', async function () {
  const tab = this.page.locator('.accounts-invoice-register nav button', { hasText: /^All Invoices/ });
  await expect(tab.locator('b')).toHaveText('0');
});
