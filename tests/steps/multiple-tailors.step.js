import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const inDays = (days) => new Date(Date.now() + 3600000 + days * 86400000).toISOString().slice(0, 10);

const login = async (phone, pin) => {
  const anon = await request.newContext();
  const body = await (await anon.post(`${API_URL}/oms/auth/login`, { data: { phone, pin } })).json();
  await anon.dispose();
  return request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${body.data.token}` } });
};

const readItem = async (world) => {
  const owner = await world.api('Owner');
  const invoices = (await (await owner.get(`${API_URL}/oms/invoices/sent`)).json()).data.invoices;
  await owner.dispose();
  return invoices.find((invoice) => invoice.invoiceNumber === world.mtInvoice)?.orderSheet?.items?.[0];
};

Given(/^an approved order for (\d+) pairs of pants in the tailor's department$/, async function (pieces) {
  const stamp = Date.now().toString().slice(-7);
  const invoiceNumber = `INVMT${stamp}`;
  const customer = `Multi Tailor ${stamp}`;
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(department, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  // Two more tailors in the same department, to share the pieces with.
  this.mtTailors = { Segun: { name: ACCOUNTS.Tailor.name, phone: ACCOUNTS.Tailor.phone, pin: ACCOUNTS.Tailor.pin } };
  for (const label of ['Second', 'Third']) {
    const phone = `0${label === 'Second' ? '84' : '85'}1${stamp}`;
    const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `${label} Tailor ${stamp}`, fullName: `${label} Tailor ${stamp}`, phone, pin: 'probe26', role: 'tailor', store: 'production', tailorDepartments: [department.key], tailorGrade: '2' } });
    expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
    this.mtTailors[label] = { name: `${label} Tailor ${stamp}`, phone, pin: 'probe26' };
  }

  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `mt.${stamp}@twif.test`, phone: `0871${stamp}`.slice(0, 11) },
      items: [{ description: 'Pants', quantity: Number(pieces), rate: 20000, amount: 20000 * Number(pieces) }],
      subtotal: 20000 * Number(pieces), balanceDue: 20000 * Number(pieces), paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `mt.${stamp}@twif.test`, amountReceived: 20000 * Number(pieces),
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: { invoiceNumber, orderSheet: { item: 'Pants', customer, measurements: 'Waist 34', delivery: inDays(14), items: [{ item: 'Pants', pieces: Number(pieces), departments: [department.key], departmentFields: { [department.key]: required } }] } },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const invoices = (await (await owner.get(`${API_URL}/oms/invoices/sent`)).json()).data.invoices;
  this.mtToken = invoices.find((invoice) => invoice.invoiceNumber === invoiceNumber)?.trackingToken;
  this.mtInvoice = invoiceNumber;
  this.mtCustomer = customer;
  this.mtDept = department.key;
  this.mtPieces = Number(pieces);
  await owner.dispose();
  await manager.dispose();
});

const assign = async (world, role, table) => {
  world.mtRows = table.hashes().map((row) => ({
    label: row.tailor,
    tailor: world.mtTailors[row.tailor].name,
    pieces: Number(row.pieces),
    dueDate: inDays(Number(row['due in days'])),
  }));
  const client = await world.api(role);
  world.attempt = await client.patch(`${API_URL}/oms/jobs/${world.mtInvoice}/assignments`, {
    data: { items: [{ index: 0, tailorAssignments: world.mtRows.map((row) => ({ tailor: row.tailor, department: world.mtDept, pieces: row.pieces, dueDate: row.dueDate })) }] },
  });
  world.attemptBody = await world.attempt.json().catch(() => ({}));
  await client.dispose();
};
When('the {word} assigns the pants as follows:', async function (role, table) { await assign(this, role, table); });
When('the {word} {word} assigns the pants as follows:', async function (a, b, table) { await assign(this, `${a} ${b}`, table); });

Then('the pants should be saved with those three tailors, pieces and due dates', async function () {
  expect(this.attempt.status(), JSON.stringify(this.attemptBody)).toBe(200);
  const item = await readItem(this);
  // Each line also carries the day it was handed over; that is checked on its own.
  expect(item.tailorAssignments.map(({ tailor, department, pieces, dueDate }) => ({ tailor, department, pieces, dueDate })))
    .toEqual(this.mtRows.map((row) => ({ tailor: row.tailor, department: this.mtDept, pieces: row.pieces, dueDate: row.dueDate })));
  for (const line of item.tailorAssignments) {
    expect(line.allocations.map((batch) => batch.pieces)).toEqual([line.pieces]);
    expect(Number.isNaN(Date.parse(line.assignedAt))).toBe(false);
  }
  // There is no due date for the garment as a whole.
  expect(item.tailorDueDate || '').toBe('');
});
Then('all three tailors should be on the item', async function () {
  const item = await readItem(this);
  expect([...item.tailors].sort()).toEqual(this.mtRows.map((row) => row.tailor).sort());
});
Then('the assignment should be refused saying the item has only {int} pieces', async function (pieces) {
  expect(this.attempt.status()).toBe(400);
  expect(this.attemptBody.message).toContain(`has only ${pieces}`);
});
Then('the assignment should be refused', async function () { expect(this.attempt.status()).toBe(400); });
Then('nothing should have been assigned', async function () {
  const item = await readItem(this);
  expect(item.tailors || []).toEqual([]);
  expect(item.tailorAssignments || []).toEqual([]);
});

const start = async (world) => {
  for (const row of world.mtRows) {
    const key = Object.keys(world.mtTailors).find((label) => world.mtTailors[label].name === row.tailor);
    const client = await login(world.mtTailors[key].phone, world.mtTailors[key].pin);
    const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.mtToken}`, { data: { status: 'In Progress' } });
    expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
    await client.dispose();
  }
};
When('the tailors start work', async function () { await start(this); });

const markReady = async (world, label) => {
  const client = await login(world.mtTailors[label].phone, world.mtTailors[label].pin);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.mtToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
};
When(/^(Segun|Second|Third) marks their pieces ready$/, async function (label) { await markReady(this, label); });

Then('the pants should not be ready as a department yet', async function () {
  const item = await readItem(this);
  expect(item.departmentReady?.[this.mtDept]).toBeFalsy();
});
Then("Segun's finish should be recorded and not Second's", async function () {
  const item = await readItem(this);
  expect(item.tailorReadyAt[this.mtTailors.Segun.name]).toBeTruthy();
  expect(item.tailorReadyAt[this.mtTailors.Second.name]).toBeFalsy();
});
Then('the pants department should now be ready', async function () {
  const item = await readItem(this);
  expect(item.departmentReady?.[this.mtDept]).toBe(true);
});
Then("each tailor's finish time should be their own", async function () {
  const item = await readItem(this);
  const a = new Date(item.tailorReadyAt[this.mtTailors.Segun.name]).getTime();
  const b = new Date(item.tailorReadyAt[this.mtTailors.Second.name]).getTime();
  expect(Number.isFinite(a) && Number.isFinite(b)).toBe(true);
  expect(b).toBeGreaterThanOrEqual(a);
});

const card = (world) => world.page.locator('.tailor-my-task-card', { hasText: world.mtCustomer });
Then('the pants task should show {string}', async function (text) {
  await expect(card(this)).toContainText(text, { timeout: 20000 });
});
Then('the pants task should read {string}', async function (text) {
  await expect(card(this).locator('.task-timing')).toHaveText(text, { timeout: 20000 });
});

When('the Production Manager opens the pants job sheet', async function () {
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.mtInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.locator('.tailor-assign-item').first()).toBeVisible({ timeout: 20000 });
});
Then('there should be no due date for all departments', async function () {
  const panel = this.page.locator('.tailor-assign-item').first();
  await expect(panel).not.toContainText(/all departments/i);
  await expect(panel).not.toContainText("Tailor's due date");
  await expect(panel.locator('.tailor-assign-due')).toHaveCount(0);
});
When('I add the seeded tailor with {int} pieces and a due date', async function (pieces) {
  const panel = this.page.locator('.tailor-assign-item').first();
  await panel.getByRole('button', { name: 'Add tailor' }).first().click();
  await panel.locator('.tailor-assign-row select').first().selectOption(ACCOUNTS.Tailor.name);
  await panel.locator('.tailor-assign-row input[type="number"]').first().fill(String(pieces));
  await panel.locator('.tailor-assign-row input[type="date"]').first().fill(inDays(6));
});
Then('the total assigned should read {string}', async function (text) {
  await expect(this.page.locator('.tailor-assign-item').first()).toContainText(text);
});
When('I give that tailor {int} pieces and try to save', async function (pieces) {
  const panel = this.page.locator('.tailor-assign-item').first();
  await panel.locator('.tailor-assign-row input[type="number"]').first().fill(String(pieces));
  await panel.getByRole('button', { name: 'Save assignment' }).click();
});
Then('the sheet should say the item has only {int} pieces', async function (pieces) {
  await expect(this.page.getByText(new RegExp(`has only ${pieces}`)).first()).toBeVisible({ timeout: 10000 });
});
When('I give that tailor {int} pieces and save', async function (pieces) {
  const panel = this.page.locator('.tailor-assign-item').first();
  await panel.locator('.tailor-assign-row input[type="number"]').first().fill(String(pieces));
  await panel.getByRole('button', { name: 'Save assignment' }).click();
});
Then('the pants should be saved with the seeded tailor and {int} pieces', async function (pieces) {
  await expect(async () => {
    const item = await readItem(this);
    expect(item.tailorAssignments).toEqual([expect.objectContaining({ tailor: ACCOUNTS.Tailor.name, department: this.mtDept, pieces, dueDate: inDays(6) })]);
  }).toPass({ timeout: 20000 });
});

const weekCounts = async (world) => {
  const manager = await world.api('Production Manager');
  const body = await (await manager.get(`${API_URL}/oms/tailor-targets`)).json();
  await manager.dispose();
  return new Map((body.data.tailors || []).map((row) => [row.name, row.completed]));
};

Given('the weekly completed counts are noted', async function () {
  this.mtCounts = await weekCounts(this);
});

When('the Production Manager marks the pants order ready', async function () {
  expect(this.attempt.status(), JSON.stringify(this.attemptBody)).toBe(200);
  // Every tailor given work finishes it first; one who already has is not asked twice.
  for (const label of Object.keys(this.mtTailors)) {
    const tailor = await login(this.mtTailors[label].phone, this.mtTailors[label].pin);
    await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.mtToken}`, { data: { status: 'Ready' } });
    await tailor.dispose();
  }
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/tracking/order-sheet/${this.mtToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
});

Then('the weekly completed counts should have risen by:', async function (table) {
  const now = await weekCounts(this);
  for (const row of table.hashes()) {
    const name = this.mtTailors[row.tailor].name;
    expect(now.get(name) - (this.mtCounts.get(name) || 0), row.tailor).toBe(Number(row.pieces));
  }
});

Then("Segun's week details should read {int} of {int} pieces for that order", async function (mine, total) {
  const client = await this.api('Tailor');
  const body = await (await client.get(`${API_URL}/oms/tailor-targets/me/jobs`)).json();
  await client.dispose();
  const job = body.data.jobs.find((entry) => entry.invoiceNumber === this.mtInvoice);
  expect(job, 'the finished order is not in the week').toBeTruthy();
  expect(job.pieces).toBe(mine);
  expect(job.items[0]).toEqual(expect.objectContaining({ pieces: total, myPieces: mine }));
});

Then("the week's pieces for that order should show on My Log", async function () {
  const row = this.page.locator('tbody tr', { hasText: this.mtInvoice });
  await expect(row).toContainText('2 of 7 pieces assigned', { timeout: 20000 });
});

