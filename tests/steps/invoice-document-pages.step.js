import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

When('an invoice document is made that is {word}', async function (word) { await make(this, word === 'part' ? 'part paid' : word); });
When('an invoice document is made that is {word} {word}', async function (a, b) { await make(this, `${a} ${b}`); });
const make = async (world, state) => {
  const total = 80000;
  const paid = state === 'part paid' ? 30000 : 0;
  const client = await world.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/html-preview`, {
    data: {
      invoiceNumber: `INVPG${Date.now().toString().slice(-6)}`,
      customer: { name: 'Page Check', phone: '08110000001' },
      items: [1, 2, 3, 4, 5].map((n) => ({ description: `Suit ${n}`, rate: total / 5, quantity: 1, amount: total / 5 })),
      subtotal: total, balanceDue: total, amountReceived: paid,
      paymentStatus: paid ? 'partial_paid' : 'unpaid',
      ...(paid ? { paymentMethod: 'transfer' } : {}),
    },
  });
  world.invoiceHtml = await response.text();
  world.outstanding = total - paid;
  await client.dispose();
  await world.page.setContent(world.invoiceHtml);
};

Then('the Balance Due box should sit inside a block that is kept whole', async function () {
  const kept = this.page.locator('[data-keep-together]').filter({ hasText: /Balance Due · NGN/ });
  await expect(kept).toHaveCount(1);
});
Then('the amount outstanding should appear once in that block', async function () {
  // The Balance Due box itself: one label, one amount. (The subtotal row above it
  // can read the same on an unpaid invoice, so the box is checked on its own.)
  const box = this.page.locator('span', { hasText: /Balance Due · NGN/ }).locator('xpath=..');
  const text = await box.innerText();
  const figure = `₦${this.outstanding.toLocaleString('en-NG')}.00`;
  expect(text.split(figure).length - 1, JSON.stringify({ text, figure })).toBe(1);
  expect(text.toLowerCase().split('balance due').length - 1).toBe(1);
});
