import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const send = async (world, { number, name, phone, email }) => {
  const client = await world.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      recipientEmail: email, invoiceNumber: number, store: 'lekki', paymentStatus: 'unpaid',
      customer: { name, phone, email },
      items: [{ description: 'Collision suit', quantity: 1, rate: 20000, amount: 20000 }],
      subtotal: 20000, balanceDue: 20000,
    },
  });
  const body = await response.json();
  await client.dispose();
  // No mail provider locally: the invoice is saved before the email fails.
  expect(response.ok() || String(body?.message || '').startsWith('Invoice saved'), JSON.stringify(body)).toBe(true);
  return body.data?.invoiceNumber;
};
const register = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json()).data.invoices;
  await client.dispose();
  return invoices;
};

Given('an invoice has been saved for a customer under a chosen number', async function () {
  const tag = Date.now().toString().slice(-7);
  this.collisionNumber = `INVCOL${tag}`;
  this.first = { name: `First Owner ${tag}`, phone: `0831${tag}`, email: `first.${tag}@example.com` };
  this.second = { name: `Second Owner ${tag}`, phone: `0832${tag}`, email: `second.${tag}@example.com` };
  expect(await send(this, { number: this.collisionNumber, ...this.first })).toBe(this.collisionNumber);
});
When("a different customer's invoice is sent under that same number", async function () {
  this.secondNumber = await send(this, { number: this.collisionNumber, ...this.second });
});
Then("the first customer's invoice should be untouched", async function () {
  const held = (await register(this)).filter((invoice) => invoice.invoiceNumber === this.collisionNumber);
  expect(held).toHaveLength(1);
  expect(held[0].customer).toBe(this.first.name);
});
Then("the second customer's invoice should be saved under a different number", async function () {
  expect(this.secondNumber).toBeTruthy();
  expect(this.secondNumber).not.toBe(this.collisionNumber);
  const saved = (await register(this)).find((invoice) => invoice.invoiceNumber === this.secondNumber);
  expect(saved?.customer).toBe(this.second.name);
});

When("the same customer's invoice is sent again under that number", async function () {
  this.resentNumber = await send(this, { number: this.collisionNumber, ...this.first });
});
Then('there should still be one invoice under that number', async function () {
  expect(this.resentNumber).toBe(this.collisionNumber);
  const held = (await register(this)).filter((invoice) => invoice.invoiceNumber === this.collisionNumber);
  expect(held).toHaveLength(1);
});
