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
