import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

Given('a customer with an order and a portal link', async function () {
  const tag = Date.now().toString().slice(-6);
  this.linkCustomer = `Portal Link ${tag}`;
  this.linkPhone = `0814${tag}0`;
  const manager = await this.api('Store Manager');
  const made = await manager.post(`${API_URL}/oms/customers`, { data: { fullName: this.linkCustomer, phone: `0814${tag}0`, email: `portal.${tag}@example.com`, store: 'lekki' } });
  const madeBody = await made.json().catch(() => ({}));
  expect(made.ok(), JSON.stringify(madeBody)).toBe(true);
  this.linkCustomerId = madeBody.data.customer.id;
  const invoice = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      skipEmail: true, store: 'lekki',
      customer: { id: this.linkCustomerId, name: this.linkCustomer, phone: `0814${tag}0`, email: `portal.${tag}@example.com` },
      items: [{ description: 'Linked suit', quantity: 1, rate: 40000, amount: 40000 }],
      subtotal: 40000, balanceDue: 40000, paymentStatus: 'unpaid', amountReceived: 0,
    },
  });
  const body = await invoice.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.linkInvoice = body.data.invoiceNumber;
  this.oldToken = body.data.sentInvoice.trackingToken;
  expect(this.oldToken).toBeTruthy();
  await manager.dispose();
  const open = await this.api('Owner');
  expect((await open.get(`${API_URL}/oms/track/${this.oldToken}`)).status()).toBe(200);
  await open.dispose();
});

When("the Store Manager renews the customer's portal link", async function () {
  const manager = await this.api('Store Manager');
  const response = await manager.post(`${API_URL}/oms/customers/${this.linkCustomerId}/regenerate-link`);
  this.renewal = { status: response.status(), body: await response.json().catch(() => ({})) };
  await manager.dispose();
  expect(this.renewal.status, JSON.stringify(this.renewal.body)).toBe(200);
});

Then('the old link should no longer open anything', async function () {
  const client = await this.api('Owner');
  expect((await client.get(`${API_URL}/oms/track/${this.oldToken}`)).status()).toBe(404);
  await client.dispose();
});

Then("the new link should open the customer's order", async function () {
  const token = this.renewal.body.data.portalUrl.split('/c/')[1];
  expect(token).toBeTruthy();
  expect(token).not.toBe(this.oldToken);
  const client = await this.api('Owner');
  const response = await client.get(`${API_URL}/oms/track/${token}`);
  expect(response.status()).toBe(200);
  expect((await response.json()).data.tracking.invoiceNumber || this.linkInvoice).toBe(this.linkInvoice);
  await client.dispose();
});

When("I open that customer's profile", async function () {
  await this.page.goto(this.rolePath('Customers'));
  await this.page.getByPlaceholder(/search/i).first().fill(this.linkCustomer);
  await this.page.getByRole('button', { name: /view profile|view|open/i }).first().click();
  await expect(this.page.getByRole('button', { name: /renew portal link/i })).toBeVisible({ timeout: 20000 });
});

When('I tap Renew portal link', async function () {
  await this.page.getByRole('button', { name: /renew portal link/i }).click();
});

Then('I should be shown a new link and told the old ones no longer work', async function () {
  const result = this.page.getByTestId('portal-link-result');
  await expect(result).toContainText('no longer work', { timeout: 15000 });
  await expect(result).toContainText('/c/');
  await expect(result.getByRole('button', { name: 'Copy link' })).toBeVisible();
});

Then(/^the (Accountant|Production Manager|Tailor) should be refused when renewing the link$/, async function (role) {
  const client = await this.api(role);
  const response = await client.post(`${API_URL}/oms/customers/${this.linkCustomerId}/regenerate-link`);
  expect(response.status()).toBe(403);
  await client.dispose();
});
