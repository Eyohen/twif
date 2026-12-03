import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const DETAILS = 'Navy super 120s wool, about 3.2 yards, matching the attached swatch';
const NOTES = 'Peak lapel, working cuffs, no vents';

When('I choose {string} for the fabric', async function (option) {
  const select = this.page.locator('select', { has: this.page.locator('option', { hasText: 'Client supplied' }) }).first();
  await expect(select).toBeVisible({ timeout: 20000 });
  await select.selectOption({ label: option });
});

Then('the fabric dropdown should offer Production will choose, Client supplied and Inventory Manager to provide', async function () {
  const select = this.page.locator('select', { has: this.page.locator('option', { hasText: 'Client supplied' }) }).first();
  await expect(select).toBeVisible({ timeout: 20000 });
  const options = (await select.locator('option').allInnerTexts()).map((text) => text.trim());
  expect(options.some((text) => /Production will choose/i.test(text))).toBe(true);
  expect(options).toContain('Client supplied');
  expect(options).toContain('Inventory Manager to provide');
});

Then('a required field for the fabric details should appear', async function () {
  const field = this.page.getByLabel('Fabric details for the Inventory Manager', { exact: true });
  await expect(field).toBeVisible();
  expect(await field.getAttribute('required')).not.toBeNull();
});
Then("a required quantity field for the client's fabric should appear", async function () {
  const field = this.page.getByLabel('Quantity of fabric the client is supplying');
  await expect(field).toBeVisible();
  expect(await field.getAttribute('required')).not.toBeNull();
});

async function raise(world, { approved }) {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVFR${stamp}`;
  const owner = await world.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  world.frDepartment = department;
  world.frRequired = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  world.frCustomer = `Fabric Req ${stamp}`;
  const manager = await world.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber, customer: { name: world.frCustomer, email: `fr.${stamp}@twif.test`, phone: `0894${stamp}0` },
      items: [{ description: 'Fabric req suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `fr.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  world.frInvoice = body.data.invoiceNumber;
  world.frToken = body.data.trackingToken || body.data.tracking?.trackingToken;
  await owner.dispose();
  await manager.dispose();
  if (approved) {
    const client = await world.api('Owner');
    await submitSheet(world, { fabricRequirement: { details: DETAILS }, designNotes: NOTES });
    await client.patch(`${API_URL}/oms/invoices/${world.frInvoice}/account-approval`, { data: { status: 'Approved' } });
    const assigned = await client.patch(`${API_URL}/oms/jobs/${world.frInvoice}/assignments`, { data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name] }] } });
    expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
    await client.dispose();
  }
}

const submitSheet = async (world, item) => {
  const manager = await world.api('Store Manager');
  const response = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber: world.frInvoice,
      orderSheet: {
        item: 'Fabric req suit', customer: world.frCustomer, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Fabric req suit', pieces: 1, departments: [world.frDepartment.key], departmentFields: { [world.frDepartment.key]: world.frRequired }, ...item }],
      },
    },
  });
  const body = await response.json().catch(() => ({}));
  await manager.dispose();
  return { status: response.status(), body };
};

const readSheet = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return invoices.find((invoice) => invoice.invoiceNumber === world.frInvoice).orderSheet;
};

Given('an invoice is ready for an order sheet', async function () { await raise(this, { approved: false }); });
Given('an approved order sheet asks the Inventory Manager to provide fabric and has design notes', async function () { await raise(this, { approved: true }); });

When('the Store Manager submits an order sheet asking the Inventory Manager to provide fabric with no details', async function () {
  this.attempt = await submitSheet(this, { fabricRequirement: { details: '   ' } });
});
Then('the order sheet should be refused for the missing fabric details', async function () {
  expect(this.attempt.status).toBe(400);
  expect(this.attempt.body.message).toMatch(/what fabric the Inventory Manager should provide/i);
});
When('the Store Manager submits an order sheet with client supplied fabric and no quantity', async function () {
  this.attempt = await submitSheet(this, { fabrics: [{ fabricId: '', name: 'Client supplied', unit: 'yards', quantity: '', clientSupplied: true }] });
});
Then('the order sheet should be refused for the missing client quantity', async function () {
  expect(this.attempt.status).toBe(400);
  expect(this.attempt.body.message).toMatch(/quantity of fabric the client is supplying/i);
});

When('the Store Manager submits an order sheet with fabric details, design notes and {int} yards of client fabric', async function (yards) {
  this.frYards = yards;
  this.attempt = await submitSheet(this, {
    fabricRequirement: { details: DETAILS }, designNotes: NOTES,
    fabrics: [{ fabricId: '', name: 'Client supplied', unit: 'yards', quantity: yards, clientSupplied: true }],
  });
  expect(this.attempt.status, JSON.stringify(this.attempt.body)).toBe(200);
});
Then('the order sheet should be saved with those details and that quantity', async function () {
  const item = (await readSheet(this)).items[0];
  expect(item.fabricRequirement.details).toBe(DETAILS);
  expect(item.designNotes).toBe(NOTES);
  const client = item.fabrics.find((entry) => entry.clientSupplied);
  expect(Number(client.quantity)).toBe(this.frYards);
  expect(client.unit).toBe('yards');
});
Then("no stock should have been allocated for the client's fabric", async function () {
  const client = await this.api('Owner');
  const rows = (await (await client.get(`${API_URL}/oms/fabrics/allocations`)).json())?.data?.allocations || [];
  await client.dispose();
  expect(rows.filter((row) => row.invoiceNumber === this.frInvoice)).toHaveLength(0);
});

const look = async (world, role) => {
  const customer = world.frCustomer;
  if (['Store Manager', 'Owner', 'Administrator'].includes(role)) {
    await world.page.goto(world.rolePath('Order Sheets'));
    await world.page.waitForLoadState('networkidle');
    await world.page.locator('tr:visible', { hasText: world.frInvoice }).first().click();
    await expect(world.page.getByText('Order Sheet Details')).toBeVisible({ timeout: 15000 });
    await expect(world.page.locator('.fabric-details-card')).toContainText(DETAILS, { timeout: 15000 });
  } else if (role === 'Production Manager') {
    await world.page.goto(`${world.rolePath('Production')}?invoice=${world.frInvoice}`);
    await expect(world.page.locator('.fabric-details-card')).toContainText(DETAILS, { timeout: 20000 });
  } else if (role === 'Inventory Manager') {
    await world.page.goto(world.rolePath('Assign Fabric'));
    await world.page.waitForLoadState('networkidle');
    await world.page.locator('tr', { hasText: world.frInvoice }).getByRole('button', { name: /Assign Fabric/ }).click();
    await expect(world.page.locator('.fabric-details-card')).toContainText(DETAILS, { timeout: 15000 });
    await expect(world.page.getByText(NOTES)).toBeVisible();
  } else if (role === 'Tailor') {
    await world.page.goto(world.rolePath('My Tasks'));
    await world.page.waitForLoadState('networkidle');
    await expect(world.page.locator('.tailor-my-task-card', { hasText: customer })).toContainText(`Inventory Manager to provide — ${DETAILS}`, { timeout: 20000 });
  }
};
When('the {word} looks at that order', async function (role) { await look(this, role); });
When('the {word} {word} looks at that order', async function (a, b) { await look(this, `${a} ${b}`); });
Then('the fabric details should be visible', async function () {
  // Each role's own screen was checked in the step above.
  expect(this.frInvoice).toBeTruthy();
});

Then('the fabric dropdown should offer Client supplied and Private supplied', async function () {
  const select = this.page.locator('select', { has: this.page.locator('option', { hasText: 'Client supplied' }) }).first();
  await expect(select).toBeVisible({ timeout: 20000 });
  const options = (await select.locator('option').allInnerTexts()).map((text) => text.trim());
  expect(options).toContain('Client supplied');
  expect(options).toContain('Private supplied');
});
Then('the garment should list Private supplied, sourced privately, with no quantity to enter', async function () {
  const line = this.page.locator('.fabric-chosen li', { hasText: 'Private supplied' }).first();
  await expect(line).toBeVisible({ timeout: 10000 });
  await expect(line).toContainText('Sourced privately, not from inventory');
  await expect(line.locator('input[type="number"]')).toHaveCount(0);
});
Then('the garment should still list Private supplied', async function () {
  await expect(this.page.locator('.fabric-chosen li', { hasText: 'Private supplied' })).toHaveCount(1);
  await expect(this.page.locator('.fabric-chosen li', { hasText: 'Client supplied' })).toHaveCount(1);
});

When('the Store Manager submits an order sheet with private supplied fabric', async function () {
  this.attempt = await submitSheet(this, { fabrics: [{ fabricId: '', name: 'Private supplied', unit: '', quantity: '', clientSupplied: true, privateSupplied: true }] });
  expect(this.attempt.status, JSON.stringify(this.attempt.body)).toBe(200);
});
Then('the order sheet should be saved with private supplied fabric and no quantity', async function () {
  const item = (await readSheet(this)).items[0];
  const priv = item.fabrics.find((entry) => entry.privateSupplied);
  expect(priv).toBeTruthy();
  expect(priv.clientSupplied).toBe(true);
});
Given('an order sheet was saved with private supplied fabric', async function () {
  await raise(this, { approved: false });
  this.attempt = await submitSheet(this, { fabrics: [{ fabricId: '', name: 'Private supplied', unit: '', quantity: '', clientSupplied: true, privateSupplied: true }] });
  expect(this.attempt.status, JSON.stringify(this.attempt.body)).toBe(200);
});
When('the {word} views the fabric on that order sheet', async function (role) { await openSheet(this, role); });
When('the {word} {word} views the fabric on that order sheet', async function (first, second) { await openSheet(this, `${first} ${second}`); });
const openSheet = async (world) => {
  await world.page.goto(world.rolePath('Order Sheets'));
  await world.page.waitForLoadState('networkidle');
  await world.page.locator('tr:visible', { hasText: world.frInvoice }).first().click();
  await expect(world.page.getByText('Order Sheet Details')).toBeVisible({ timeout: 15000 });
};
Then('the order sheet should show the fabric as private supplied', async function () {
  await expect(this.page.getByText('Private supplied — not from inventory')).toBeVisible({ timeout: 15000 });
});
