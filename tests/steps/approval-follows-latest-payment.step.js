import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL, ACCOUNTS } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an approved part-paid invoice', async function () {
  const tag = Date.now().toString().slice(-6);
  const manager = await this.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', customer: { name: `Later Pay ${tag}`, email: `later.${tag}@twif.test`, phone: `0871${tag}0` },
      items: [{ description: 'Later payment suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'partial_paid', paymentMethod: 'transfer', amountReceived: 36000,
      recipientEmail: `later.${tag}@twif.test`,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  this.laterInvoice = body.data.invoiceNumber;
  await manager.dispose();
  const accountant = await this.api('Accountant');
  const approval = await accountant.patch(`${API_URL}/oms/invoices/${this.laterInvoice}/account-approval`, { data: { status: 'Approved' } });
  expect(approval.status(), JSON.stringify(await approval.json().catch(() => ({})))).toBe(200);
  await accountant.dispose();
});

When(/^the (Store Manager|Administrator|Owner|Accountant) records a further (\d+) on it$/, async function (role, amount) {
  const client = await this.api(role);
  const response = await client.patch(`${API_URL}/oms/invoices/${this.laterInvoice}/payment`, {
    data: { amountReceived: Number(amount), method: 'transfer', paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] },
  });
  expect(response.status(), JSON.stringify(await response.json().catch(() => ({})))).toBe(200);
  await client.dispose();
});

When('the Accountant approves that payment', async function () {
  const client = await this.api('Accountant');
  const invoice = (await (await client.get(`${API_URL}/oms/invoices/sent/${encodeURIComponent(this.laterInvoice)}`)).json()).data.invoice;
  const waiting = (invoice.paymentHistory || []).filter((entry) => entry.reviewStatus === 'Pending Accounts');
  expect(waiting.length, 'no payment is waiting for review').toBeGreaterThan(0);
  for (const entry of waiting) {
    const response = await client.patch(`${API_URL}/oms/invoices/${this.laterInvoice}/payments/${entry.id}/review`, { data: { status: 'Approved' } });
    expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  }
  await client.dispose();
});

const statusOnPage = async (world, role) => {
  const account = ACCOUNTS[role];
  await world.signInAs(role);
  await world.page.goto(world.rolePath('Invoices'));
  await world.page.getByPlaceholder(/search invoice/i).first().fill(world.laterInvoice);
  const row = world.page.locator('tr', { hasText: world.laterInvoice }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  return { row, account };
};

Then(/^the invoice should read "([^"]+)" for the Store Manager, Administrator and Owner$/, async function (text) {
  for (const role of ['Store Manager', 'Administrator', 'Owner']) {
    await statusOnPage(this, role).then(async ({ row }) => {
      const wanted = new RegExp(text, 'i');
      await expect(row, `${role} should see ${text}`).toContainText(wanted, { timeout: 20000 });
      if (text !== 'Approved') await expect(row).not.toContainText(/Approved/);
    });
  }
});
Then('the invoice should read {string} for the Accountant', async function (text) {
  const { row } = await statusOnPage(this, 'Accountant');
  await expect(row).toContainText(new RegExp(text, 'i'), { timeout: 20000 });
  if (text !== 'Approved') await expect(row).not.toContainText(/Approved/);
});
