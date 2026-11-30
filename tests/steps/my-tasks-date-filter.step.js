import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export async function raise(world, label, dueDate) {
  const stamp = `${Date.now().toString().slice(-6)}${label.length}`;
  const invoiceNumber = `INVDT${stamp}`;
  const customer = `Dated ${label} ${stamp}`;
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
      customer: { name: customer, email: `dt.${stamp}@twif.test`, phone: `0851${stamp}`.slice(0, 11) },
      items: [{ description: 'Dated suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `dt.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Dated suit', customer, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Dated suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, {
    data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name], tailorDueDate: dueDate }] },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  await manager.dispose();
  return customer;
}

Given('a tailor has tasks due this week, last week, and in an earlier year', async function () {
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const lastWeek = new Date(monday); lastWeek.setDate(monday.getDate() - 5);
  this.dueThisWeek = iso(today);
  this.dueLastWeek = iso(lastWeek);
  this.dueEarlier = `${today.getFullYear() - 1}-06-15`;
  this.tasks = {
    thisWeek: await raise(this, 'ThisWeek', this.dueThisWeek),
    lastWeek: await raise(this, 'LastWeek', this.dueLastWeek),
    earlier: await raise(this, 'Earlier', this.dueEarlier),
  };
});

const KEYS = { 'this week': 'thisWeek', 'last week': 'lastWeek', 'in an earlier year': 'earlier' };
const choose = async (world, label) => {
  await world.page.getByLabel('Filter by date').selectOption({ label });
  await world.page.waitForTimeout(400);
};

When('I open My Tasks and choose the {string} date filter', async function (label) {
  await this.page.goto(this.rolePath('My Tasks'));
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.getByLabel('Filter by date')).toBeVisible({ timeout: 20000 });
  await choose(this, label);
});
When('I choose the {string} date filter', async function (label) { await choose(this, label); });

When('I set the range to the day the earlier-year task is due', async function () {
  await this.page.getByLabel('From date').fill(this.dueEarlier);
  await this.page.getByLabel('To date').fill(this.dueEarlier);
  await this.page.waitForTimeout(400);
});

Then(/^I should see the task due (this week|last week|in an earlier year)$/, async function (which) {
  await expect(this.page.locator('.tailor-my-task-card', { hasText: this.tasks[KEYS[which]] })).toBeVisible({ timeout: 15000 });
});
Then(/^I should not see the task due (this week|last week|in an earlier year)$/, async function (which) {
  await expect(this.page.locator('.tailor-my-task-card').first().or(this.page.getByText(/No tasks match|Assigned jobs will appear/))).toBeVisible({ timeout: 15000 });
  await expect(this.page.locator('.tailor-my-task-card', { hasText: this.tasks[KEYS[which]] })).toHaveCount(0);
});
