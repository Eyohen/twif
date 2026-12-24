import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const readInvoice = async (world) => {
  const client = await world.api('Owner');
  const list = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return list.find((invoice) => invoice.invoiceNumber === world.pcInvoice);
};

Given(/^an invoice for (\d+) recorded as Fully Paid$/, async function (total) {
  const stamp = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      skipEmail: true, store: 'lekki',
      customer: { name: `Correction Customer ${stamp}`, phone: `0861${stamp}0`, email: `pc.${stamp}@example.com` },
      items: [{ description: 'Corrected suit', quantity: 1, rate: Number(total), amount: Number(total) }],
      subtotal: Number(total), balanceDue: Number(total), paymentStatus: 'fully_paid', paymentMethod: 'transfer', amountReceived: Number(total),
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json();
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.pcInvoice = body.data.invoiceNumber;
  this.pcTotal = Number(total);
  await manager.dispose();
  const accountant = await this.api('Accountant');
  const approved = await accountant.patch(`${API_URL}/oms/invoices/${this.pcInvoice}/account-approval`, { data: { status: 'Approved' } });
  expect(approved.ok(), await approved.text()).toBe(true);
  await accountant.dispose();
  expect((await readInvoice(this)).paymentStatus).toBe('Fully Paid');
});

const correct = async (world, role, status, reason, amountPaid) => {
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/invoices/${world.pcInvoice}/payment-correction`, {
    data: { paymentStatus: status, reason, ...(amountPaid !== undefined ? { amountPaid } : {}) },
  });
  world.pcResult = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
};
const KEY = { Unpaid: 'unpaid', 'Partially Paid': 'partial_paid', 'Fully Paid': 'fully_paid' };

When(/^the (.+) corrects it to (Unpaid|Fully Paid) because "(.*)"$/, async function (role, status, reason) { await correct(this, role, KEY[status], reason); });
When(/^the (.+) corrects it to Partially Paid with (\d+) received because "(.*)"$/, async function (role, amount, reason) { await correct(this, role, 'partial_paid', reason, Number(amount)); });
When('the Owner withdraws the approval', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/invoices/${this.pcInvoice}/account-approval`, { data: { status: 'Pending Accounts' } });
  expect(response.ok(), await response.text()).toBe(true);
  await owner.dispose();
});

Then(/^the invoice should read (Unpaid|Partial Paid|Fully Paid) with (\d+) balance due and (nothing|\d+) recorded as paid$/, async function (label, balance, paid) {
  const invoice = await readInvoice(this);
  expect(invoice.paymentStatus).toBe(label);
  expect(Number(invoice.balanceDue)).toBe(Number(balance));
  expect(Number(invoice.paid || 0)).toBe(paid === 'nothing' ? 0 : Number(paid));
});
Then('the invoice should still read Fully Paid', async function () {
  expect((await readInvoice(this)).paymentStatus).toBe('Fully Paid');
});
Then('the earlier payment should still be in the payment history', async function () {
  const history = (await readInvoice(this)).paymentHistory;
  expect(history.some((entry) => Number(entry.amount) === this.pcTotal && !entry.correction)).toBe(true);
  expect(history.reduce((sum, entry) => sum + Number(entry.amount), 0)).toBe(0);
});
Then(/^the audit trail should show (\w+), (.+) to (.+) and the reason "(.*)"$/, async function (name, from, to, reason) {
  const log = (await readInvoice(this)).paymentCorrections;
  const last = log[log.length - 1];
  expect(last.by).toBe(name);
  expect(last.previousStatus).toBe(KEY[from]);
  expect(last.newStatus).toBe(KEY[to]);
  expect(last.reason).toBe(reason);
  expect(Number.isNaN(new Date(last.at).getTime())).toBe(false);
});
Then('the audit trail should have {int} entries', async function (count) {
  expect((await readInvoice(this)).paymentCorrections.length).toBe(count);
});
Then('the correction should be refused with {string}', function (text) {
  expect(this.pcResult.status, JSON.stringify(this.pcResult.body)).toBe(400);
  expect(this.pcResult.body.message).toContain(text);
});
Then('the correction should be refused as not allowed', function () { expect(this.pcResult.status).toBe(403); });

When("the Owner opens that invoice's edit page", async function () {
  await this.signInAs('Owner');
  await this.page.goto(this.rolePath('Invoices'));
  await this.page.waitForLoadState('networkidle');
  const row = this.page.locator('tr', { hasText: this.pcInvoice }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  await row.locator('button').last().click();
  await this.page.getByText('Edit Invoice', { exact: true }).first().click();
  await expect(this.page.getByTestId('payment-correction')).toBeVisible({ timeout: 15000 });
});
When('chooses to correct it to Unpaid giving the reason {string}', async function (reason) {
  const card = this.page.getByTestId('payment-correction');
  await card.getByLabel('Corrected payment status').selectOption('unpaid');
  await card.getByLabel('Reason for the correction').fill(reason);
  await card.getByRole('button', { name: 'Correct payment status' }).click();
});
Then('the page should say the payment record was corrected', async function () {
  await expect(this.page.getByTestId('payment-correction').getByRole('status')).toContainText('corrected and logged', { timeout: 15000 });
  await expect(this.page.getByTestId('payment-corrections-log')).toContainText('Recorded against the wrong customer');
});
