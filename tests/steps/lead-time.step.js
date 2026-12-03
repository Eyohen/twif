import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const dayFromNow = (days) => new Date(Date.now() + 3600000 + days * 86400000).toISOString().slice(0, 10);
const OFFSET = { yesterday: -1, today: 0, tomorrow: 1 };

async function raise(world, { delivery, tailorDue, ready }) {
  const stamp = Date.now().toString().slice(-7);
  const invoiceNumber = `INVLT${stamp}`;
  const customer = `Lead Time ${stamp}`;
  const owner = await world.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(department, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  const manager = await world.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `lt.${stamp}@twif.test`, phone: `0861${stamp}`.slice(0, 11) },
      items: [{ description: 'Lead time suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `lt.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: { invoiceNumber, orderSheet: { item: 'Lead time suit', customer, measurements: 'Chest 40', delivery, items: [{ item: 'Lead time suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }] } },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, {
    data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name], tailorDueDate: tailorDue }] },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  const invoices = (await (await owner.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  const token = invoices.find((invoice) => invoice.invoiceNumber === invoiceNumber)?.trackingToken;
  await owner.dispose();
  await manager.dispose();
  world.ltInvoice = invoiceNumber;
  world.ltCustomer = customer;
  world.ltToken = token;
  if (ready) {
    const tailor = await world.api('Tailor');
    for (const status of ['In Progress', 'Ready']) {
      const response = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${token}`, { data: { status } });
      expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
    }
    await tailor.dispose();
    const pm = await world.api('Production Manager');
    const response = await pm.patch(`${API_URL}/oms/tracking/order-sheet/${token}`, { data: { status: 'Ready' } });
    expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
    await pm.dispose();
  }
}

Given(/^an order with a delivery date (yesterday|today|tomorrow) that Production has marked ready$/, async function (when) {
  await raise(this, { delivery: dayFromNow(OFFSET[when]), tailorDue: dayFromNow(7), ready: true });
});
Given('an order with a delivery date tomorrow that is not marked ready yet', async function () {
  await raise(this, { delivery: dayFromNow(1), tailorDue: dayFromNow(7), ready: false });
});
Given('an order with a delivery date tomorrow and a tailor due date yesterday that Production has marked ready', async function () {
  await raise(this, { delivery: dayFromNow(1), tailorDue: dayFromNow(-1), ready: true });
});

const row = (world) => world.page.locator('.os-desktop-table tbody tr', { hasText: world.ltInvoice });
const colours = { green: 'rgb(42, 125, 79)', red: 'rgb(194, 69, 58)' };
Then('that order should read {string} in {word} under Marked Ready', async function (status, colour) {
  await this.page.getByPlaceholder(/Search/).first().fill(this.ltInvoice).catch(() => {});
  await expect(row(this)).toBeVisible({ timeout: 20000 });
  const tag = row(this).locator('.lead-time');
  await expect(tag).toHaveText(status);
  await expect(tag).toHaveCSS('color', colours[colour]);
});
Then('that order should show no lead-time status', async function () {
  await this.page.getByPlaceholder(/Search/).first().fill(this.ltInvoice).catch(() => {});
  await expect(row(this)).toBeVisible({ timeout: 20000 });
  await expect(row(this).locator('.lead-time')).toHaveCount(0);
});

Then('the order should have its lead-time status saved as {string}', async function (status) {
  const owner = await this.api('Owner');
  const invoices = (await (await owner.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await owner.dispose();
  const found = invoices.find((invoice) => invoice.invoiceNumber === this.ltInvoice);
  expect(found.orderSheet.leadTimeStatus).toBe(status);
});

const stats = async (world, role, params = {}) => {
  const client = await world.api(role);
  const response = await client.get(`${API_URL}/oms/stats/lead-time`, { params });
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), data: body.data };
};

When('I look at the store lead-time performance', async function () {
  await this.page.getByRole('button', { name: 'Lead Time', exact: true }).click().catch(() => {});
  await expect(this.page.locator('.lead-time-table')).toBeVisible({ timeout: 20000 });
});
Then("the Lekki row should match the stores' figures from the server", async function () {
  // The Reports page opens on this month, so the figures are asked for the same range.
  const today = dayFromNow(0);
  const { data } = await stats(this, 'Owner', { from: `${today.slice(0, 8)}01`, to: today });
  const lekki = data.stores.find((entry) => entry.store === 'lekki');
  expect(lekki.ready).toBeGreaterThan(0);
  expect(lekki.delayed).toBeGreaterThan(0);
  const cells = await this.page.locator('.lead-time-table tbody tr', { hasText: lekki.name }).first().locator('td').allInnerTexts();
  expect(cells.slice(1)).toEqual([String(lekki.ready), String(lekki.onTime), String(lekki.delayed), `${lekki.onTimePercent}%`, `${lekki.delayedPercent}%`]);
});
Then('the on-time and delayed percentages should add up to 100 for stores with orders', async function () {
  const { data } = await stats(this, 'Owner');
  for (const entry of data.stores.filter((store) => store.ready > 0)) {
    expect(Math.round((entry.onTimePercent + entry.delayedPercent) * 10) / 10).toBe(100);
  }
});

Then("the Overview should show the Lead-Time Performance for their own store", async function () {
  const panel = this.page.locator('.lead-time-panel[aria-label="Lead-Time Performance"]');
  await expect(panel).toBeVisible({ timeout: 20000 });
  const { data } = await stats(this, 'Store Manager');
  await expect(panel.locator('.lead-time-card').nth(0).locator('strong')).toHaveText(String(data.total.ready), { timeout: 15000 });
  await expect(panel.locator('.lead-time-card').nth(2).locator('strong')).toHaveText(String(data.total.delayed));
  await expect(this.page.locator('.lead-time-table')).toHaveCount(0);
});
When('a Store Manager of the Lekki store asks for the lead-time statistics', async function () {
  const tag = Date.now().toString().slice(-7);
  const owner = await this.api('Owner');
  const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `Lekki Manager ${tag}`, fullName: `Lekki Manager ${tag}`, phone: `0823${tag}`, pin: 'probe26', role: 'store_manager', store: 'lekki' } });
  expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
  await owner.dispose();
  const anon = await request.newContext();
  const login = await (await anon.post(`${API_URL}/oms/auth/login`, { data: { phone: `0823${tag}`, pin: 'probe26' } })).json();
  await anon.dispose();
  const client = await request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${login.data.token}` } });
  const response = await client.get(`${API_URL}/oms/stats/lead-time`);
  this.scoped = { status: response.status(), data: (await response.json()).data };
  await client.dispose();
});
Then('only the Lekki store should be in the answer', async function () {
  expect(this.scoped.status).toBe(200);
  expect(this.scoped.data.stores.map((entry) => entry.store)).toEqual(['lekki']);
});
Then("its figures should match the Owner's figures for Lekki", async function () {
  const { data } = await stats(this, 'Owner');
  const lekki = data.stores.find((entry) => entry.store === 'lekki');
  expect(this.scoped.data.stores[0].ready).toBe(lekki.ready);
  expect(this.scoped.data.total.ready).toBe(lekki.ready);
  expect(this.scoped.data.total.delayed).toBe(lekki.delayed);
});

When('the {word} asks for the lead-time statistics', async function (role) { this.attempt = { status: () => 0 }; const r = await stats(this, role); this.attempt = { status: () => r.status }; });
When('the {word} {word} asks for the lead-time statistics', async function (a, b) { const r = await stats(this, `${a} ${b}`); this.attempt = { status: () => r.status }; });
