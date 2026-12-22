import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const inDays = (days) => new Date(Date.now() + 3600000 + days * 86400000).toISOString().slice(0, 10);

const loginAs = async (phone, pin) => {
  const anon = await request.newContext();
  const body = await (await anon.post(`${API_URL}/oms/auth/login`, { data: { phone, pin } })).json();
  await anon.dispose();
  return request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${body.data.token}` } });
};

const sheetAs = async (world, role) => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  const invoice = (body.data.invoices || []).find((entry) => entry.invoiceNumber === world.rbInvoice);
  return { ...invoice.orderSheet, trackingToken: invoice.trackingToken };
};

Given('an order of three garments in one department, the signed-in tailor having the last one', async function () {
  await raiseThreeGarments(this, true);
});
Given('an order of three garments in one department, given to three different tailors', async function () {
  await raiseThreeGarments(this, false);
});
async function raiseThreeGarments(world, seededLast) {
  const self = world;
  await (async function () {
  const stamp = Date.now().toString().slice(-7);
  this.rbInvoice = `INVRB${stamp}`;
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(department, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  this.rbDept = department.key;

  this.rbTailors = [{ name: ACCOUNTS.Tailor.name, phone: ACCOUNTS.Tailor.phone, pin: ACCOUNTS.Tailor.pin }];
  for (const [label, prefix] of [['Second', '84'], ['Third', '85']]) {
    const phone = `0${prefix}2${stamp}`;
    const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `${label} Tailor ${stamp}`, fullName: `${label} Tailor ${stamp}`, phone, pin: 'probe26', role: 'tailor', store: 'all', tailorDepartment: department.key, tailorDepartments: [department.key] } });
    expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
    this.rbTailors.push({ name: `${label} Tailor ${stamp}`, phone, pin: 'probe26' });
  }

  if (seededLast) this.rbTailors = [this.rbTailors[1], this.rbTailors[2], this.rbTailors[0]];
  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: this.rbInvoice,
      customer: { name: `Ready By ${stamp}`, email: '', phone: `0881${stamp}`.slice(0, 11) },
      items: [{ description: 'Three garments', quantity: 3, rate: 20000, amount: 60000 }],
      subtotal: 60000, balanceDue: 60000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', skipEmail: true, amountReceived: 60000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: { invoiceNumber: this.rbInvoice, orderSheet: { item: 'Three garments', customer: `Ready By ${stamp}`, measurements: 'Chest 40', delivery: inDays(14),
      items: [1, 2, 3].map((n) => ({ item: `Garment ${n}`, pieces: 1, delivery: inDays(14), departments: [department.key], departmentFields: { [department.key]: required } })) } },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${this.rbInvoice}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${this.rbInvoice}/assignments`, {
    data: { items: this.rbTailors.map((tailor, index) => ({ index, tailorAssignments: [{ tailor: tailor.name, department: department.key, pieces: 1, dueDate: inDays(5) }] })) },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  this.rbToken = (await sheetAs(this, 'Owner')).trackingToken;
  await owner.dispose(); await manager.dispose();
  }).call(self);
}

const markReady = async (world, tailor) => {
  const client = await loginAs(tailor.phone, tailor.pin);
  const started = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.rbToken}`, { data: { status: 'In Progress' } });
  expect(started.ok(), JSON.stringify(await started.json().catch(() => ({})))).toBe(true);
  // As the app does: the whole job as that tailor sees it, with the status changed.
  const mine = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  const sheet = (mine.data.invoices || []).find((invoice) => invoice.invoiceNumber === world.rbInvoice).orderSheet;
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.rbToken}`, { data: { ...sheet, status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
};

When('each tailor marks their own garment Ready in turn, the third tailor first', async function () {
  for (const index of [2, 0, 1]) await markReady(this, this.rbTailors[index]);
});
When('only the third tailor marks their garment Ready', async function () { await markReady(this, this.rbTailors[2]); });

const readyByOf = (sheet) => sheet.items.map((item) => item.departmentReadyBy?.[sheet.rbDept] || null);

Then('each garment should record its own tailor as the one who marked it Ready', async function () {
  const sheet = await sheetAs(this, 'Owner');
  sheet.items.forEach((item, index) => {
    expect(item.departmentReady?.[this.rbDept], `garment ${index + 1} ready`).toBe(true);
    expect(item.departmentReadyBy?.[this.rbDept], `garment ${index + 1} marked ready by`).toBe(this.rbTailors[index].name);
  });
});
Then("the Production Manager's copy should show the same names", async function () {
  const sheet = await sheetAs(this, 'Production Manager');
  sheet.items.forEach((item, index) => expect(item.departmentReadyBy?.[this.rbDept]).toBe(this.rbTailors[index].name));
});
Then('only the third garment should be Ready, by the third tailor', async function () {
  const sheet = await sheetAs(this, 'Production Manager');
  expect(sheet.items.map((item) => Boolean(item.departmentReady?.[this.rbDept]))).toEqual([false, false, true]);
  expect(sheet.items[2].departmentReadyBy?.[this.rbDept]).toBe(this.rbTailors[2].name);
  expect(sheet.items[0].departmentReadyBy?.[this.rbDept] || null).toBeNull();
  expect(sheet.items[1].departmentReadyBy?.[this.rbDept] || null).toBeNull();
});

When('the signed-in tailor marks their garment ready from My Tasks', async function () {
  // Started the way the app starts it, then finished from the page.
  const client = await this.api('Tailor');
  const started = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.rbToken}`, { data: { status: 'In Progress' } });
  expect(started.ok(), JSON.stringify(await started.json().catch(() => ({})))).toBe(true);
  await client.dispose();
  await this.signInAs('Tailor');
  await this.page.goto(`${this.rolePath('My Tasks')}?invoice=${this.rbInvoice}`);
  const markReady = this.page.getByRole('button', { name: /^mark ready$/i }).first();
  await expect(markReady).toBeEnabled({ timeout: 30000 });
  await markReady.click();
  await this.page.getByRole('button', { name: /yes, mark ready/i }).click();
  await expect(async () => {
    const sheet = await sheetAs(this, 'Owner');
    expect(sheet.items[2].departmentReady?.[this.rbDept]).toBe(true);
  }).toPass({ timeout: 20000 });
});
Then('their page should show the garment as marked ready', async function () {
  await expect(this.page.getByRole('button', { name: 'Marked ready' }).first()).toBeVisible({ timeout: 20000 });
});
Then("the Production Manager's copy should show only the last garment ready, by the signed-in tailor", async function () {
  const sheet = await sheetAs(this, 'Production Manager');
  expect(sheet.items.map((item) => Boolean(item.departmentReady?.[this.rbDept]))).toEqual([false, false, true]);
  expect(sheet.items[2].departmentReadyBy?.[this.rbDept]).toBe(ACCOUNTS.Tailor.name);
});

Given('an order of one garment of two pieces, shared between two tailors', async function () {
  const stamp = Date.now().toString().slice(-7);
  this.rbInvoice = `INVRS${stamp}`;
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  this.rbDept = department.key;
  const phone = `0862${stamp}`;
  const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `Partner Tailor ${stamp}`, fullName: `Partner Tailor ${stamp}`, phone, pin: 'probe26', role: 'tailor', store: 'all', tailorDepartment: department.key, tailorDepartments: [department.key] } });
  expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
  this.rbTailors = [{ name: ACCOUNTS.Tailor.name, phone: ACCOUNTS.Tailor.phone, pin: ACCOUNTS.Tailor.pin }, { name: `Partner Tailor ${stamp}`, phone, pin: 'probe26' }];
  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, { data: { store: 'lekki', invoiceNumber: this.rbInvoice, customer: { name: `Shared ${stamp}`, email: '', phone: `0883${stamp}`.slice(0, 11) }, items: [{ description: 'Pair', quantity: 2, rate: 20000, amount: 40000 }], subtotal: 40000, balanceDue: 40000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', skipEmail: true, amountReceived: 40000, paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] } });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, { data: { invoiceNumber: this.rbInvoice, orderSheet: { item: 'Pair', customer: `Shared ${stamp}`, measurements: 'Waist 34', delivery: inDays(14), items: [{ item: 'Pair', pieces: 2, delivery: inDays(14), departments: [department.key], departmentFields: { [department.key]: required } }] } } });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${this.rbInvoice}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${this.rbInvoice}/assignments`, { data: { items: [{ index: 0, tailorAssignments: this.rbTailors.map((tailor) => ({ tailor: tailor.name, department: department.key, pieces: 1, dueDate: inDays(5) })) }] } });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  this.rbToken = (await sheetAs(this, 'Owner')).trackingToken;
  await owner.dispose(); await manager.dispose();
});
When('the first tailor marks their share ready', async function () { await markReady(this, this.rbTailors[0]); });
When('the second tailor marks their share ready', async function () { await markReady(this, this.rbTailors[1]); });
const departmentStatus = async (world) => {
  await world.signInAs('Production Manager');
  await world.page.goto(`${world.rolePath('Production')}?invoice=${world.rbInvoice}`);
  const status = world.page.locator('.department-status').first();
  await expect(status).toBeVisible({ timeout: 30000 });
  return status;
};
Then('the Production page should read "Not ready yet" with the first tailor named as finished', async function () {
  const status = await departmentStatus(this);
  await expect(status).toContainText('Not ready yet');
  await expect(status).toContainText(`${this.rbTailors[0].name} finished their share`);
  await expect(status).not.toContainText(this.rbTailors[1].name);
});
Then('the Production page should read "Ready" with both tailors named', async function () {
  const status = await departmentStatus(this);
  await expect(status).toContainText(/Ready ·/);
  await expect(status).toContainText(this.rbTailors[0].name);
  await expect(status).toContainText(this.rbTailors[1].name);
});
