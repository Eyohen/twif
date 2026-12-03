import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an invoice is raised and paid by bank transfer', async function () {
  const stamp = Date.now().toString().slice(-6);
  const client = await this.api('Store Manager');
  const sent = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: `INVPM${stamp}`,
      customer: { name: `Method Customer ${stamp}`, email: `method.${stamp}@twif.test`, phone: `0871${stamp}0` },
      items: [{ description: 'Method suit', quantity: 1, rate: 40000, amount: 40000 }],
      subtotal: 40000, balanceDue: 40000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `method.${stamp}@twif.test`, amountReceived: 40000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  await client.dispose();
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.transferInvoice = body.data.invoiceNumber;
});

const banner = (page) => page.locator('div', { has: page.getByText('Bank Transfers', { exact: true }) }).filter({ hasText: /₦/ }).last();
Then('the Bank Transfers banner should count at least one payment', async function () {
  await expect(this.page.getByText('Bank Transfers', { exact: true })).toBeVisible({ timeout: 20000 });
  const text = await banner(this.page).innerText();
  expect(Number(text.match(/Bank Transfers\s*\n?\s*(\d+)/)?.[1] ?? 0), text).toBeGreaterThan(0);
});
Then('the Breakdown by method should show Bank Transfer with at least one payment', async function () {
  const card = this.page.locator('.os-card', { hasText: 'Breakdown by method' }).first();
  const row = card.locator('span', { hasText: /^Bank Transfer$/ }).locator('xpath=../..');
  const text = await row.first().innerText();
  expect(Number(text.match(/(\d+)\s*\(/)?.[1] ?? 0), text).toBeGreaterThan(0);
});
When('I filter the payments by {string}', async function (method) {
  await this.page.locator('select', { has: this.page.locator('option', { hasText: 'Payment Method' }) }).selectOption({ label: method });
});
Then('that invoice should be listed', async function () {
  await this.page.getByPlaceholder(/Search by customer/).fill(this.transferInvoice);
  await expect(this.page.locator('tbody tr', { hasText: this.transferInvoice }).first()).toBeVisible({ timeout: 15000 });
});
Then('every listed payment should read Bank Transfer', async function () {
  await this.page.getByPlaceholder(/Search by customer/).fill('');
  const rows = await this.page.locator('.recon-table-desktop tbody tr, table tbody tr').evaluateAll((trs) => trs.map((tr) => tr.innerText).filter(Boolean));
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) expect(row).toContain('Bank Transfer');
});
