import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an order sheet with two tailors assigned to it', async function () {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVTWO${stamp}`;
  const customer = `Two Tailor Customer ${stamp}`;
  const owner = await this.api('Owner');

  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(department, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  // A second tailor in the same department, removed again at the end.
  this.secondTailor = `Second Tailor ${stamp}`;
  const created = await owner.post(`${API_URL}/oms/staff`, {
    data: { displayName: this.secondTailor, fullName: this.secondTailor, phone: `0822${stamp}0`, pin: 'probe26', role: 'tailor', store: 'production', tailorDepartments: [department.key], tailorGrade: '2' },
  });
  const createdBody = await created.json();
  expect(created.status(), createdBody?.message).toBe(201);
  this.secondTailorId = createdBody?.data?.staffUser?.id;

  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `two.${stamp}@twif.test`, phone: `0823${stamp}0` },
      items: [{ description: 'Two tailor suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `two.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Two tailor suit', customer, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Two tailor suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, {
    data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name, this.secondTailor] }] },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  await manager.dispose();
  this.twoInvoice = invoiceNumber;
});

const openList = async (world, role) => {
  await world.signInAs(role);
  await world.page.goto(world.rolePath('Order Sheets'));
  await world.page.waitForLoadState('networkidle');
};

When('the {word} opens the Order Sheets list', async function (role) { await openList(this, role); });
When('the {word} {word} opens the Order Sheets list', async function (a, b) { await openList(this, `${a} ${b}`); });

Then('the list row should name both tailors and no "more"', async function () {
  const row = this.page.locator('tr:visible', { hasText: this.twoInvoice }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  await expect(row).toContainText(ACCOUNTS.Tailor.name);
  await expect(row).toContainText(this.secondTailor);
  await expect(row).not.toContainText(/\+\d+ more/);
});

const openSheet = async (world) => {
  await world.page.locator('tr:visible', { hasText: world.twoInvoice }).first().click();
  await expect(world.page.getByText('Order Sheet Details')).toBeVisible({ timeout: 15000 });
};
When('the {word} opens that order sheet', async function (_role) { await openSheet(this); });
When('the {word} {word} opens that order sheet', async function (_first, _second) { await openSheet(this); });

Then('the order sheet should list both tailors under Tailors', async function () {
  const info = this.page.locator('.os-page').filter({ hasText: 'Order Sheet Details' }).first();
  await expect(info).toContainText(/tailors/i);
  await expect(info).toContainText(`${ACCOUNTS.Tailor.name}, ${this.secondTailor}`);
});

Then('the extra tailor is removed again', async function () {
  const owner = await this.api('Owner');
  if (this.secondTailorId) await owner.delete(`${API_URL}/oms/staff/${this.secondTailorId}`);
  await owner.dispose();
});
