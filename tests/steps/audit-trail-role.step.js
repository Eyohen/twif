import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
Given(/^an invoice raised by the (.+)$/, async function (role) {
  const stamp = Date.now().toString().slice(-6);
  const client = await this.api(role);
  const sent = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      skipEmail: true, store: 'lekki',
      customer: { name: `Audit Customer ${stamp}`, phone: `0871${stamp}0`, email: `au.${stamp}@example.com` },
      items: [{ description: 'Audit suit', quantity: 1, rate: 30000, amount: 30000 }],
      subtotal: 30000, balanceDue: 30000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', amountReceived: 30000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json();
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.auditInvoice = body.data.invoiceNumber;
  await client.dispose();
});
When('the Accountant opens that invoice to check who raised it', async function () {
  await this.signInAs('Accountant');
  await this.page.goto(`${this.rolePath('Invoices')}?review=${this.auditInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.getByText('Submitted By').first()).toBeVisible({ timeout: 20000 });
});
Then('Submitted By should read {string}', async function (text) {
  await expect(this.page.locator('dt', { hasText: 'Submitted By' }).first().locator('xpath=following-sibling::dd[1]')).toHaveText(text);
});
Then('the audit timeline should say {string}', async function (text) {
  await expect(this.page.getByText(text).first()).toBeVisible();
});
