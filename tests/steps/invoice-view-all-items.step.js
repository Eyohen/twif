import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an invoice with three different items', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.multiInvoice = `INVMULTI${stamp}`;
  this.multiItems = [`Charcoal suit ${stamp}`, `Silk shirt ${stamp}`, `Wool coat ${stamp}`];
  const client = await this.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: this.multiInvoice,
      customer: { name: `Multi Customer ${stamp}`, email: `multi.${stamp}@twif.test`, phone: `0816${stamp}0` },
      items: [
        { description: this.multiItems[0], quantity: 1, rate: 90000, amount: 90000 },
        { description: this.multiItems[1], quantity: 2, rate: 20000, amount: 40000 },
        { description: this.multiItems[2], quantity: 1, rate: 60000, amount: 60000 },
      ],
      subtotal: 190000, balanceDue: 190000, paymentStatus: 'partial_paid', paymentMethod: 'transfer',
      recipientEmail: `multi.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  // The email cannot be sent on a machine with no mail provider; the invoice is saved first.
  const body = await response.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBe(this.multiInvoice);
  await client.dispose();
});

When('the {word} views that invoice', async function (role) {
  await this.signInAs(role);
  await this.page.goto(this.rolePath('Invoices'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator(`[aria-label="Actions for ${this.multiInvoice}"]:visible`).first().click();
  await this.page.getByText('View Invoice', { exact: true }).first().click();
  await expect(this.page.locator('.store-order-hero')).toBeVisible({ timeout: 15000 });
});

When('the {word} {word} views that invoice', async function (first, second) {
  await this.signInAs(`${first} ${second}`);
  await this.page.goto(this.rolePath('Invoices'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator(`[aria-label="Actions for ${this.multiInvoice}"]:visible`).first().click();
  await this.page.getByText('View Invoice', { exact: true }).first().click();
  await expect(this.page.locator('.store-order-hero')).toBeVisible({ timeout: 15000 });
});

Then('all three items should be listed on it', async function () {
  const panel = this.page.locator('.invoice-items');
  await expect(panel).toBeVisible();
  for (const name of this.multiItems) await expect(panel).toContainText(name);
  await expect(panel.locator('.invoice-lines-row')).toHaveCount(3);
});

Then('the header should name every item and count all the pieces', async function () {
  const hero = this.page.locator('.store-order-hero');
  for (const name of this.multiItems) await expect(hero).toContainText(name);
  await expect(hero).toContainText('4 pieces');
});

Then('the items should total {int}', async function (amount) {
  const total = this.page.locator('.invoice-lines-total');
  await expect(total).toContainText('Total');
  await expect(total).toContainText(`₦${amount.toLocaleString('en-NG')}`);
});

When('the screen is as narrow as a phone', async function () {
  await this.page.setViewportSize({ width: 390, height: 800 });
});

Then('the items should fit the screen without scrolling sideways', async function () {
  const fit = await this.page.locator('.invoice-lines').evaluate((node) => {
    let parent = node;
    const widest = [node, ...node.querySelectorAll('*')].reduce((max, element) => Math.max(max, element.getBoundingClientRect().right), 0);
    // Nothing inside the list reaches past the screen, and no ancestor scrolls sideways.
    const scrolls = [];
    while (parent && parent !== document.body) { if (parent.scrollWidth > parent.clientWidth + 1) scrolls.push(parent.className); parent = parent.parentElement; }
    return { widest, screen: window.innerWidth, scrolls, page: document.documentElement.scrollWidth };
  });
  expect(fit.widest).toBeLessThanOrEqual(fit.screen);
  expect(fit.page).toBeLessThanOrEqual(fit.screen + 1);
  expect(fit.scrolls).toEqual([]);
});
