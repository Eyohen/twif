import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function raise(world, { paid }) {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVNP${stamp}`;
  const owner = await world.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key)) || departments.find((entry) => entry.status === 'active');
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  const manager = await world.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: `No Payment ${stamp}`, email: `np.${stamp}@twif.test`, phone: `0893${stamp}0` },
      items: [{ description: 'Unpaid suit', quantity: 1, rate: 100000, amount: 100000 }],
      subtotal: 100000, balanceDue: 100000, paymentStatus: paid ? 'partial_paid' : 'unpaid', paymentMethod: 'transfer',
      recipientEmail: `np.${stamp}@twif.test`, amountReceived: paid,
      ...(paid ? { paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] } : {}),
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  world.npInvoice = body.data.invoiceNumber;
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber: world.npInvoice,
      orderSheet: {
        item: 'Unpaid suit', customer: `No Payment ${stamp}`, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Unpaid suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  await manager.dispose();
}

Given('an invoice with nothing paid on it has an order sheet', async function () { await raise(this, { paid: 0 }); });
Given('an invoice with {int} paid on it has an order sheet', async function (paid) { await raise(this, { paid }); });

const find = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return invoices.find((invoice) => invoice.invoiceNumber === world.npInvoice);
};

Given('the Owner sends that order to production despite no payment', async function () {
  const invoice = await find(this);
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/tracking/order-sheet/${invoice.trackingToken}`, { data: { status: 'Assigned', overrideProductionHold: true } });
  const body = await response.json().catch(() => ({}));
  await owner.dispose();
  expect(response.status(), JSON.stringify(body)).toBe(200);
  expect((await find(this)).orderSheet.productionOverride?.by).toBe(ACCOUNTS.Owner.name);
});

const rowFor = (world) => world.page.locator('table tbody tr:visible', { hasText: world.npInvoice }).first();

Then('that order should be listed in Orders with no created date', async function () {
  const row = rowFor(this);
  await expect(row).toBeVisible({ timeout: 20000 });
  const cells = (await row.locator('td').allInnerTexts()).map((value) => value.trim());
  // Created is the column before Actions.
  expect(cells[cells.length - 2]).toBe('—');
});
Then('that order should be listed in Order Sheets with no created date', async function () {
  const row = rowFor(this);
  await expect(row).toBeVisible({ timeout: 20000 });
  const cells = (await row.locator('td').allInnerTexts()).map((value) => value.trim());
  expect(cells[cells.length - 2]).toBe('—');
});

const today = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
Then("that order's created date should be the day of its first payment", async function () {
  const invoice = await find(this);
  expect(invoice.firstPaymentAt, 'the invoice carries no first payment date').toBeTruthy();
  const row = rowFor(this);
  await expect(row).toBeVisible({ timeout: 20000 });
  const cells = (await row.locator('td').allInnerTexts()).map((value) => value.trim());
  expect(cells[cells.length - 2]).toBe(new Date(invoice.firstPaymentAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }));
  expect(today()).toBeTruthy();
});
Then("that order sheet's created date should be the day of its first payment", async function () {
  const invoice = await find(this);
  const row = rowFor(this);
  await expect(row).toBeVisible({ timeout: 20000 });
  const cells = (await row.locator('td').allInnerTexts()).map((value) => value.trim());
  expect(cells[cells.length - 2]).toBe(new Date(invoice.firstPaymentAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }));
});

When("I open that order's details", async function () {
  await this.page.goto(`${this.rolePath('Orders')}?invoice=${this.npInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.getByText('Order Details').first()).toBeVisible({ timeout: 20000 });
});
Then('its activity should say it was approved without meeting the payment requirement by the Owner with a date and time', async function () {
  const activity = this.page.locator('.os-card', { hasText: 'Activity' }).last();
  const entry = activity.locator('div', { hasText: /Approved for production without meeting the payment requirement/ }).last();
  await expect(entry).toBeVisible({ timeout: 15000 });
  await expect(entry).toContainText(ACCOUNTS.Owner.name);
  await expect(activity).toContainText(/\d{2} \w{3} \d{4}/);
});
When('the Accountant opens that invoice for the approval record', async function () {
  await this.signInAs('Accountant');
  await this.page.goto(`${this.rolePath('Invoices')}?review=${this.npInvoice}`);
  await expect(this.page.getByText('Activity Log')).toBeVisible({ timeout: 20000 });
});
Then('the activity log should say it was approved for production without the payment requirement by the Owner', async function () {
  const log = this.page.locator('.os-card', { hasText: 'Activity Log' }).last();
  await expect(log).toContainText('Approved for production without meeting the payment requirement');
  await expect(log).toContainText(ACCOUNTS.Owner.name);
});

// The order was sent to production by an override while Accounts had not
// approved it; left in place it would be mistaken for a held order by other
// scenarios, so its sheet is taken off again.
Then('the test order sheet is removed again', async function () {
  const owner = await this.api('Owner');
  const response = await owner.delete(`${API_URL}/oms/invoices/${this.npInvoice}/order-sheet`);
  const status = response.status();
  const text = await response.text();
  await owner.dispose();
  expect(status, text).toBe(200);
});
