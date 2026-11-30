import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an invoice of 8 tuxedos at 550000 with 240000 off and 8 shirts at 75000', async function () {
  const stamp = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: `INVLT${stamp}`,
      customer: { name: `Line Total ${stamp}`, email: `lt.${stamp}@twif.test`, phone: `0891${stamp}0` },
      items: [
        { description: 'Black lapel-less jacquard tuxedo', quantity: 8, rate: 550000, discountMode: 'amount', discountAmount: 240000, amount: 4160000 },
        { description: 'White oxford shirt', quantity: 8, rate: 75000, amount: 600000 },
      ],
      subtotal: 5000000, balanceDue: 4760000, paymentStatus: 'partial_paid', paymentMethod: 'transfer',
      recipientEmail: `lt.${stamp}@twif.test`, amountReceived: 832000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.lineInvoice = body.data.invoiceNumber;
  await manager.dispose();
});

When('the Accountant opens that invoice for review', async function () {
  await this.page.goto(`${this.rolePath('Invoices')}?review=${this.lineInvoice}`);
  await expect(this.page.getByText('Review Invoice', { exact: false }).first()).toBeVisible({ timeout: 20000 });
});

const row = (world, text) => world.page.locator('tbody tr', { hasText: text }).first();
const cells = async (world, text) => (await row(world, text).locator('td').allInnerTexts()).map((value) => value.replace(/\s+/g, ' ').trim());

Then('the tuxedo line should read unit price 550,000 quantity 8 and total 4,160,000', async function () {
  await expect(row(this, 'tuxedo')).toBeVisible({ timeout: 15000 });
  const [, quantity, unit, total] = await cells(this, 'tuxedo');
  expect(quantity).toBe('8');
  expect(unit).toContain('550,000');
  expect(total).toContain('4,160,000');
  expect(total).not.toContain('33,280,000');
});
Then('the shirt line should read unit price 75,000 quantity 8 and total 600,000', async function () {
  const [, quantity, unit, total] = await cells(this, 'shirt');
  expect(quantity).toBe('8');
  expect(unit).toContain('75,000');
  expect(total).toContain('600,000');
});
Then('the review should show a subtotal of 5,000,000 and a total of 4,760,000', async function () {
  const text = await this.page.locator('body').innerText();
  expect(text).toMatch(/Subtotal\s*₦?5,000,000/);
  expect(text).toMatch(/Total Amount\s*₦?4,760,000/);
});
Then('nothing on the page should show the inflated 33,280,000', async function () {
  expect(await this.page.locator('body').innerText()).not.toContain('33,280,000');
});
