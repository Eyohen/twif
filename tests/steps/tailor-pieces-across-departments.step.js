import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { ACCOUNTS, API_URL } from '../support/world.js';

const requireFromServer = createRequire(new URL('../../../server/package.json', import.meta.url));
const targets = requireFromServer('./utils/tailorTargets.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const inDays = (days) => new Date(Date.now() + 3600000 + days * 86400000).toISOString().slice(0, 10);

Then('a tailor holding 3 pieces in each of two departments should be counted at 6 pieces', function () {
  const item = { pieces: 3, tailorAssignments: [{ tailor: 'Ayo', department: 'a', pieces: 3 }, { tailor: 'Ayo', department: 'b', pieces: 3 }] };
  expect(targets.piecesOfItem(item, 'Ayo')).toBe(6);
});
Then('a tailor holding 3 pieces in one department only should still be counted at 3 pieces', function () {
  const item = { pieces: 3, tailorAssignments: [{ tailor: 'Ayo', department: 'a', pieces: 3 }, { tailor: 'Bisi', department: 'b', pieces: 3 }] };
  expect(targets.piecesOfItem(item, 'Ayo')).toBe(3);
});
Then('two tailors sharing the pieces of one department should each be counted at their own share', function () {
  const item = { pieces: 3, tailorAssignments: [{ tailor: 'Ayo', department: 'a', pieces: 2 }, { tailor: 'Bisi', department: 'a', pieces: 1 }] };
  expect(targets.piecesOfItem(item, 'Ayo')).toBe(2);
  expect(targets.piecesOfItem(item, 'Bisi')).toBe(1);
});

Given('an order of 3 pieces in two departments, all given to one tailor in both', async function () {
  const stamp = Date.now().toString().slice(-7);
  this.tpInvoice = `INVTP${stamp}`;
  const owner = await this.api('Owner');
  const departments = ((await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || []).filter((entry) => entry.status === 'active');
  expect(departments.length, 'needs two active departments').toBeGreaterThanOrEqual(2);
  const [first, second] = departments;
  const required = (department) => Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  const phone = `0891${stamp}`;
  const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `Both Depts ${stamp}`, fullName: `Both Depts ${stamp}`, phone, pin: 'probe26', role: 'tailor', store: 'all', tailorDepartment: first.key, tailorDepartments: [first.key, second.key] } });
  expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
  this.tpTailor = { name: `Both Depts ${stamp}`, phone, pin: 'probe26' };
  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, { data: { store: 'lekki', invoiceNumber: this.tpInvoice, customer: { name: `Kaftan ${stamp}`, email: '', phone: `0884${stamp}`.slice(0, 11) }, items: [{ description: 'Kaftan', quantity: 3, rate: 20000, amount: 60000 }], subtotal: 60000, balanceDue: 60000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', skipEmail: true, amountReceived: 60000, paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] } });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, { data: { invoiceNumber: this.tpInvoice, orderSheet: { item: 'Kaftan', customer: `Kaftan ${stamp}`, measurements: 'Chest 40', delivery: inDays(14), items: [{ item: 'Kaftan', pieces: 3, delivery: inDays(14), departments: [first.key, second.key], departmentFields: { [first.key]: required(first), [second.key]: required(second) } }] } } });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${this.tpInvoice}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${this.tpInvoice}/assignments`, { data: { items: [{ index: 0, tailorAssignments: [first, second].map((department) => ({ tailor: this.tpTailor.name, department: department.key, pieces: 3, dueDate: inDays(5) })) }] } });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  await owner.dispose(); await manager.dispose();
});

When('that tailor opens My Tasks', async function () {
  // The tailor made for this scenario, signed in the way the seeded accounts are.
  ACCOUNTS['Both Depts'] = { ...ACCOUNTS.Tailor, name: this.tpTailor.name, phone: this.tpTailor.phone, pin: this.tpTailor.pin };
  await this.signInAs('Both Depts');
  await this.page.goto(`${this.rolePath('My Tasks')}`);
  await this.page.waitForLoadState('networkidle');
  const row = this.page.getByText(`Kaftan ${this.tpInvoice.slice(5)}`, { exact: false }).first();
  if (await row.isVisible().catch(() => false)) await row.click();
});
Then('their Your Pieces figure should read 6', async function () {
  const card = this.page.locator('div').filter({ hasText: /Kaftan/ }).filter({ hasText: 'Your Pieces' }).last();
  await expect(card).toContainText('Your Pieces', { timeout: 30000 });
  await expect(card.getByText(/^6$/).first()).toBeVisible();
});
Then('the job sheet should say 6 pieces are assigned to them', async function () {
  await expect(this.page.getByText(/6 pieces assigned/).first()).toBeVisible({ timeout: 20000 });
});

Then('an older garment naming one tailor in two departments should be counted at 6 pieces for a tailor in both', function () {
  const item = { pieces: 3, tailors: ['Ayo'], departments: ['a', 'b'] };
  expect(targets.piecesOfItem(item, 'Ayo', ['a', 'b'])).toBe(6);
});
Then('the same older garment should be counted at 3 pieces when only one department is theirs', function () {
  const item = { pieces: 3, tailors: ['Ayo'], departments: ['a', 'b'] };
  expect(targets.piecesOfItem(item, 'Ayo', ['a'])).toBe(3);
  expect(targets.piecesOfItem(item, 'Ayo', [])).toBe(3);
});

When(/^the (.+) opens the (.+) page$/, async function (role, page) {
  await this.signInAs(role);
  await this.page.goto(this.rolePath(page));
  await this.page.waitForLoadState('networkidle');
});
Then('the order should show 6 pieces', async function () {
  const customer = `Kaftan ${this.tpInvoice.slice(5)}`;
  // The newest order is at the top of both lists. Read the row by its own text.
  const row = this.page.locator('tr', { hasText: customer }).first();
  await expect(row).toBeVisible({ timeout: 30000 });
  await expect(row).toContainText(/(?<!\d)6 (pcs|pieces)/);
});

const sentOrder = async (world) => {
  const owner = await world.api('Owner');
  const body = await (await owner.get(`${API_URL}/oms/invoices/sent`)).json();
  await owner.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.tpInvoice);
};
const itemOf = async (world) => (await sentOrder(world)).orderSheet.items[0];
Given('that tailor has finished the work and Production has marked it Ready', async function () {
  const token = (await sentOrder(this)).trackingToken;
  ACCOUNTS[this.tpTailor.name] = { ...ACCOUNTS.Tailor, name: this.tpTailor.name, phone: this.tpTailor.phone, pin: this.tpTailor.pin };
  const tailor = await this.api(this.tpTailor.name);
  const finished = await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${token}`, { data: { status: 'Ready' } });
  expect(finished.ok(), JSON.stringify(await finished.json().catch(() => ({})))).toBe(true);
  await tailor.dispose();
  const pm = await this.api('Production Manager');
  const ready = await pm.patch(`${API_URL}/oms/tracking/order-sheet/${token}`, { data: { status: 'Ready' } });
  expect(ready.ok(), JSON.stringify(await ready.json().catch(() => ({})))).toBe(true);
  await pm.dispose();
  const garment = await itemOf(this);
  this.tpDepartments = [...new Set((garment.tailorAssignments || []).map((line) => line.department))];
  if (!this.tpDepartments.length) this.tpDepartments = garment.departments;
});
const scoreIn = async (world, role, department, score) => {
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/jobs/${world.tpInvoice}/scores`, { data: { scores: [{ itemIndex: 0, tailor: world.tpTailor.name, score, department }] } });
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};
Then('the tailor should be scored 9 in the first department only', async function () {
  const item = await itemOf(this);
  expect(item.departmentScores[this.tpDepartments[0]][this.tpTailor.name].score).toBe(9);
  expect(item.departmentScores[this.tpDepartments[1]]).toBeUndefined();
  expect(item.scores?.[this.tpTailor.name]).toBeUndefined();
});
Then('the tailor should still need scoring in the second department', async function () {
  const item = await itemOf(this);
  expect(item.departmentScores?.[this.tpDepartments[1]]?.[this.tpTailor.name]).toBeUndefined();
});
Then('scoring that tailor for a department they do not work in should be refused', async function () {
  const r = await scoreIn(this, 'Production Manager', 'no-such-department', 5);
  expect(r.status).toBe(400);
});

Given('the assignment is saved the older way, naming only the tailor', async function () {
  const owner = await this.api('Owner');
  const saved = await owner.patch(`${API_URL}/oms/jobs/${this.tpInvoice}/assignments`, { data: { items: [{ index: 0, tailors: [this.tpTailor.name] }] } });
  expect(saved.ok(), JSON.stringify(await saved.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  const item = await itemOf(this);
  expect(item.tailorAssignments, 'older form has no shares').toBeUndefined();
});
When(/^the Production Manager scores that tailor (\d+) in the first department$/, async function (n) {
  const r = await scoreIn(this, 'Production Manager', this.tpDepartments[0], Number(n));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
});
When(/^the Owner scores that tailor (\d+) in the second department$/, async function (n) {
  const r = await scoreIn(this, 'Owner', this.tpDepartments[1], Number(n));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
});
Then(/^the tailor's scores should be (\d+) and (\d+), kept apart$/, async function (a, b) {
  const item = await itemOf(this);
  expect(item.departmentScores[this.tpDepartments[0]][this.tpTailor.name].score).toBe(Number(a));
  expect(item.departmentScores[this.tpDepartments[1]][this.tpTailor.name].score).toBe(Number(b));
});

When(/^the (Production Manager|Owner) opens that order's job sheet$/, async function (role) {
  await this.signInAs(role);
  await this.page.goto(this.rolePath('Production'));
  await this.page.getByPlaceholder(/search/i).first().fill(this.tpInvoice);
  const row = this.page.locator('tbody tr', { hasText: this.tpInvoice }).first();
  await expect(row).toBeVisible({ timeout: 30000 });
  await row.getByRole('button', { name: /view/i }).click();
  await expect(this.page.locator('.tailor-assign-row').first()).toBeVisible({ timeout: 20000 });
});
Then("each department's tailor row should have its own score field under the due date", async function () {
  const rows = this.page.locator('.tailor-assign-row');
  expect(await rows.count()).toBe(2);
  for (let i = 0; i < 2; i++) {
    const stack = rows.nth(i).locator('.tailor-assign-due-stack');
    const due = await stack.locator('.tailor-assign-due').boundingBox();
    const score = await stack.locator('.tailor-assign-score').boundingBox();
    expect(score.y, `row ${i + 1}: score below the due date`).toBeGreaterThan(due.y + due.height - 1);
  }
  await expect(this.page.locator('.tailor-assign-scores select')).toHaveCount(0);
});
Then("the first department's field should read 7 and the second should say not scored", async function () {
  const rows = this.page.locator('.tailor-assign-row');
  await expect(rows.nth(0).locator('.tailor-assign-score select')).toHaveValue('7');
  await expect(rows.nth(1).locator('.tailor-assign-score > span')).toContainText('not scored');
});
