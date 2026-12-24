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
  // The test has just set the dates from the start of this month to today.
  const today = dayFromNow(0);
  const { data } = await stats(this, 'Owner', { from: `${today.slice(0, 8)}01`, to: today });
  const lekki = data.stores.find((entry) => entry.store === 'lekki');
  expect(lekki.ready).toBeGreaterThan(0);
  expect(lekki.delayed).toBeGreaterThan(0);
  // The panel is refreshed when the dates change, so wait for the figures to arrive.
  const row = this.page.locator('.lead-time-table tbody tr', { hasText: lekki.name }).first();
  await expect.poll(async () => (await row.locator('td').allInnerTexts()).slice(1), { timeout: 15000 })
    .toEqual([String(lekki.ready), String(lekki.onTime), String(lekki.delayed), `${lekki.onTimePercent}%`, `${lekki.delayedPercent}%`]);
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
  // The Store Manager's Overview opens on Today, and the section follows that.
  const today = dayFromNow(0);
  const { data } = await stats(this, 'Store Manager', { from: today, to: today });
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

// The Store Manager's panel is a row of cards; the Production Manager's is the per-store
// table the Owner and Admin read, whose "All stores" row holds the totals.
const perStore = (world) => world.role === 'Production Manager';
const ownPanel = (world) => world.page.locator(perStore(world)
  ? '.lead-time-panel[aria-label="Store Manager Lead-Time Performance"]'
  : '.lead-time-panel[aria-label="Lead-Time Performance"]');
const figureCells = (world) => (perStore(world) ? ownPanel(world).locator('.lead-time-table tfoot td') : ownPanel(world).locator('.lead-time-card strong'));
const ownFigures = async (world) => {
  const values = await figureCells(world).allInnerTexts();
  const at = perStore(world) ? 1 : 0;
  return { ready: values[at], onTime: values[at + 1], delayed: values[at + 2], onTimePercent: values[at + 3], delayedPercent: values[at + 4] };
};
const firstFigure = (world) => figureCells(world).nth(perStore(world) ? 1 : 0);
const settle = async (world) => { await expect(firstFigure(world)).toBeVisible({ timeout: 15000 }); };

When('I choose a custom lead-time range from today to today', async function () {
  const panel = ownPanel(this);
  await panel.getByLabel('Lead-time period').selectOption('custom');
  await panel.getByLabel('Lead-time from').fill(dayFromNow(0));
  await panel.getByLabel('Lead-time to').fill(dayFromNow(0));
  this.ltRange = { from: dayFromNow(0), to: dayFromNow(0) };
});
When('I choose a custom lead-time range in January 2020', async function () {
  const panel = ownPanel(this);
  await panel.getByLabel('Lead-time period').selectOption('custom');
  await panel.getByLabel('Lead-time from').fill('2020-01-01');
  await panel.getByLabel('Lead-time to').fill('2020-01-31');
  this.ltRange = { from: '2020-01-01', to: '2020-01-31' };
});
When('I choose all time for the lead-time figures', async function () {
  await ownPanel(this).getByLabel('Lead-time period').selectOption('all');
  this.ltRange = {};
});
const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);
const matchServer = async (world) => {
  const { data } = await stats(world, world.role === 'Production Manager' ? 'Production Manager' : 'Store Manager', world.ltRange || {});
  await expect(firstFigure(world)).toHaveText(String(data.total.ready), { timeout: 15000 });
  expect(await ownFigures(world)).toEqual({
    ready: String(data.total.ready), onTime: String(data.total.onTime), delayed: String(data.total.delayed),
    onTimePercent: percent(data.total.onTimePercent), delayedPercent: percent(data.total.delayedPercent),
  });
  return data;
};
Then('the lead-time figures should match the server for that range and count at least one delayed order', async function () {
  const data = await matchServer(this);
  expect(data.total.delayed).toBeGreaterThan(0);
});
Then('the lead-time figures should show no orders and no percentages', async function () {
  await expect(firstFigure(this)).toHaveText('0', { timeout: 15000 });
  expect(await ownFigures(this)).toEqual({ ready: '0', onTime: '0', delayed: '0', onTimePercent: '—', delayedPercent: '—' });
});
Then('the lead-time figures should match the server for all time', async function () { await matchServer(this); });

Then('there should be a Store Manager Lead-Time Performance section with no filter of its own', async function () {
  const panel = this.page.locator('.lead-time-panel[aria-label="Store Manager Lead-Time Performance"]');
  await expect(panel).toBeVisible({ timeout: 20000 });
  await expect(panel.locator('input[type="date"], select')).toHaveCount(0);
});
When('I set the report dates to January 2020', async function () {
  await this.page.locator('.owner-period-filter').getByRole('button', { name: 'Custom', exact: true }).click();
  const dates = this.page.locator('input[type="date"]');
  await dates.nth(0).fill('2020-01-01');
  await dates.nth(1).fill('2020-01-31');
});
When('I set the report dates from the start of this month to today', async function () {
  const custom = this.page.locator('.owner-period-filter').getByRole('button', { name: 'Custom', exact: true });
  if (await custom.getAttribute('aria-pressed') !== 'true') await custom.click();
  const dates = this.page.locator('input[type="date"]');
  await dates.nth(0).fill(`${dayFromNow(0).slice(0, 8)}01`);
  await dates.nth(1).fill(dayFromNow(0));
});
Then('every store should show no orders ready', async function () {
  const rows = this.page.locator('.lead-time-table tbody tr');
  await expect(rows.first()).toBeVisible({ timeout: 20000 });
  await expect.poll(async () => (await rows.locator('td:nth-child(2)').allInnerTexts()).every((value) => value.trim() === '0'), { timeout: 15000 }).toBe(true);
});

Then('the Overview should show the Lead-Time Performance for all stores', async function () {
  const panel = this.page.locator('.lead-time-panel[aria-label="Store Manager Lead-Time Performance"]');
  await expect(panel).toBeVisible({ timeout: 20000 });
  const { data } = await stats(this, 'Production Manager');
  // The same per-store report the Owner and Admin read: a row for each store and an All stores row.
  await expect(panel.locator('.lead-time-table tfoot td').nth(1)).toHaveText(String(data.total.ready), { timeout: 15000 });
  await expect(panel.locator('.lead-time-table tfoot td').nth(3)).toHaveText(String(data.total.delayed));
  expect(data.stores.length).toBeGreaterThan(1);
  await expect(panel.locator('.lead-time-table tbody tr')).toHaveCount(data.stores.length);
  await expect(panel.locator('.lead-time-card')).toHaveCount(0);
});
Then("the Production Manager's lead-time figures should equal the Owner's", async function () {
  const mine = await stats(this, 'Production Manager');
  const owners = await stats(this, 'Owner');
  expect(mine.status).toBe(200);
  expect(mine.data.total).toEqual(owners.data.total);
  expect(mine.data.stores.map((entry) => entry.store)).toEqual(owners.data.stores.map((entry) => entry.store));
});

// The date pair each standard period stands for, worked out here on its own.
const periodDays = (label) => {
  const iso = (d) => d.toISOString().slice(0, 10);
  const now = new Date(Date.now() + 3600000);
  const y = now.getUTCFullYear();
  if (label === 'Today') return { from: iso(now), to: iso(now) };
  if (label === 'Yesterday') { const d = new Date(now.getTime() - 86400000); return { from: iso(d), to: iso(d) }; }
  if (label === 'This Year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  throw new Error(`no range for ${label}`);
};
const PERIOD_VALUES = { Today: 'today', Yesterday: 'yesterday', 'This Year': 'year' };
Then('the lead-time section has no filter of its own on the Overview', async function () {
  await expect(ownPanel(this).locator('.lead-time-card').first()).toBeVisible({ timeout: 15000 });
  await expect(ownPanel(this).getByLabel('Lead-time period')).toHaveCount(0);
  await expect(ownPanel(this).locator('select, input')).toHaveCount(0);
});
Then(/^the lead-time figures should match the server for the page period "(.+)" and count at least one delayed order$/, async function (label) {
  this.ltRange = periodDays(label);
  const data = await matchServer(this);
  expect(data.total.delayed).toBeGreaterThan(0);
});
Then(/^the lead-time figures should match the server for the page period "(.+)"$/, async function (label) {
  this.ltRange = periodDays(label);
  await matchServer(this);
});
Then('the lead-time filter should offer Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, All Time and Custom', async function () {
  const options = await ownPanel(this).getByLabel('Lead-time period').locator('option').allInnerTexts();
  expect(options).toEqual(['Last Month', 'Last Week', 'Yesterday', 'Today', 'This Week', 'This Month', 'This Year', 'All Time', 'Custom']);
});
When('I pick the lead-time period {string}', async function (label) {
  await ownPanel(this).getByLabel('Lead-time period').selectOption(PERIOD_VALUES[label]);
  this.ltRange = periodDays(label);
});
Then('the lead-time figures should match the server for that range', async function () {
  await matchServer(this);
});
