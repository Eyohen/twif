import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const readOrder = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice);
};

export async function raiseOrder(world, { withOtherDepartment, noEmail = false, raisedBy = null, pieces = 1, images = false }) {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVRDY${stamp}${Math.floor(Math.random() * 90 + 10)}`;
  const customer = `Ready Customer ${stamp}`;
  const client = await world.api();

  const departments = (await (await client.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await client.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const tailor = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(tailor?.tailorDepartments || []), tailor?.tailorDepartment].filter(Boolean));
  const mine = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(mine, `the seeded tailor works in ${[...theirs].join(', ') || 'no department'}`).toBeTruthy();
  const other = withOtherDepartment
    ? departments.find((entry) => entry.status === 'active' && !theirs.has(entry.key))
    : null;
  if (withOtherDepartment) expect(other, 'needs a second active department the tailor does not work in').toBeTruthy();
  const chosen = [mine, ...(other ? [other] : [])];
  const required = (department) => Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  world.readyDepartments = { mine: mine.key, other: other?.key || null };

  const raiser = raisedBy ? await world.api(raisedBy) : client;
  await raiser.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: noEmail ? '' : `rdy.${stamp}@twif.test`, phone: `0817${stamp}0` },
      items: [{ description: 'Ready test suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: noEmail ? '' : `rdy.${stamp}@twif.test`, ...(noEmail ? { skipEmail: true } : {}), amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await client.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Ready test suit', customer, measurements: 'Chest 40, Waist 34',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{
          item: 'Ready test suit', pieces,
          delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
          departments: chosen.map((department) => department.key),
          ...(images ? { styleImages: [{ label: 'Front', name: 'front.png', dataUrl: PNG }, { label: 'Back', name: 'back.png', dataUrl: PNG }] } : {}),
          departmentFields: Object.fromEntries(chosen.map((department) => [department.key, required(department)])),
        }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await client.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  world.readyInvoice = invoiceNumber;
  world.readyCustomer = customer;

  const assigned = await client.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, {
    data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name] }] },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  await client.dispose();

  // The tailor starts it, as they would from My Tasks.
  const order = await readOrder(world);
  const tailorClient = await world.api('Tailor');
  const started = await tailorClient.patch(`${API_URL}/oms/tracking/order-sheet/${order.trackingToken}`, { data: { status: 'In Progress' } });
  expect(started.ok(), JSON.stringify(await started.json().catch(() => ({})))).toBe(true);
  await tailorClient.dispose();
  world.readyToken = order.trackingToken;
}

Given("an approved order with two departments, one of them the tailor's, which the tailor has started", async function () {
  await raiseOrder(this, { withOtherDepartment: true });
});

Given("an approved order whose only department is the tailor's, which the tailor has started", async function () {
  await raiseOrder(this, { withOtherDepartment: false });
});

When('the tailor marks their department ready from My Tasks', async function () {
  await this.signInAs('Tailor');
  await this.page.goto(this.rolePath('My Tasks'));
  await this.page.waitForLoadState('networkidle');
  const card = this.page.locator('div')
    .filter({ hasText: this.readyCustomer })
    .filter({ has: this.page.getByRole('button', { name: /^mark ready$/i }) })
    .last();
  await expect(card.getByRole('button', { name: /^mark ready$/i })).toBeEnabled({ timeout: 15000 });
  await card.getByRole('button', { name: /^mark ready$/i }).click();
  await this.page.getByRole('button', { name: /yes, mark ready/i }).click();
  await expect(async () => {
    const order = await readOrder(this);
    expect(order.orderSheet.items[0].departmentReady?.[this.readyDepartments.mine]).toBe(true);
  }).toPass({ timeout: 20000 });
});

Then("only the tailor's department should be recorded as ready, with the time", async function () {
  const item = (await readOrder(this)).orderSheet.items[0];
  expect(item.departmentReady[this.readyDepartments.mine]).toBe(true);
  expect(Number.isNaN(new Date(item.departmentReadyAt[this.readyDepartments.mine]).getTime()), 'no time was recorded').toBe(false);
  expect(item.departmentReadyBy[this.readyDepartments.mine]).toBe(ACCOUNTS.Tailor.name);
  if (this.readyDepartments.other) {
    expect(item.departmentReady[this.readyDepartments.other], 'the other department was marked as well').toBeFalsy();
    expect(item.departmentReadyAt?.[this.readyDepartments.other]).toBeUndefined();
  }
});

Then('the order should not be Ready', async function () {
  expect((await readOrder(this)).orderSheet.status).toBe('In Progress');
});

Then('the order should be Ready', async function () {
  await expect(async () => {
    expect((await readOrder(this)).orderSheet.status).toBe('Ready');
  }).toPass({ timeout: 15000 });
});

When('the Production Manager opens that job', async function () {
  await this.signInAs('Production Manager');
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.readyInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.locator('.department-status').first()).toBeVisible({ timeout: 20000 });
});

Then("the tailor's department should read Ready on the job sheet", async function () {
  await expect(this.page.locator('.department-status', { hasText: /^\s*status\s*ready/i }).first()).toBeVisible();
});

Then('the other department should read Not ready yet on the job sheet', async function () {
  await expect(this.page.locator('.department-status', { hasText: /not ready yet/i })).toHaveCount(1);
});

Then('the order button should read {string}', async function (label) {
  await expect(this.page.getByRole('button', { name: label, exact: true })).toBeVisible();
  await expect(this.page.getByRole('button', { name: /^mark as ready$/i })).toHaveCount(0);
});

When('the Production Manager confirms the order as ready', async function () {
  // A job is only Ready once its tailor has finished; one who already has is not asked twice.
  const tailor = await this.api('Tailor');
  await tailor.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  await tailor.dispose();
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When('the Production Manager saves the job from a copy loaded before that', async function () {
  const client = await this.api('Production Manager');
  const order = await readOrder(this);
  // What a stale screen would send back: the items without any readiness on them.
  const items = order.orderSheet.items.map(({ departmentReady, departmentReadyAt, departmentReadyBy, ...rest }) => ({ ...rest, departmentNotes: { note: 'edited' } }));
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { items } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When('the tailor tries to mark their department ready through the API', async function () {
  const client = await this.api('Tailor');
  this.attempt = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  this.attemptBody = await this.attempt.json().catch(() => ({}));
  await client.dispose();
});

Then('the request should be refused as already confirmed', async function () {
  expect(this.attempt.status(), JSON.stringify(this.attemptBody)).toBe(409);
});
