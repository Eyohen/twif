import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const stockOf = async (world, id) => {
  const client = await world.api('Owner');
  const list = (await (await client.get(`${API_URL}/oms/fabrics`)).json())?.data?.fabrics || [];
  await client.dispose();
  return Number(list.find((fabric) => fabric.id === id)?.quantity);
};
const readOrder = async (world) => {
  const client = await world.api('Owner');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  return invoices.find((invoice) => invoice.invoiceNumber === world.fabricInvoice);
};
const allocationsFor = async (world) => {
  const client = await world.api('Owner');
  const rows = (await (await client.get(`${API_URL}/oms/fabrics/allocations`)).json())?.data?.allocations || [];
  await client.dispose();
  return rows.filter((row) => row.invoiceNumber === world.fabricInvoice);
};

// The page drops ?invoice= once it has opened the job, so a reload shows the
// board; the job is opened again from a fresh load of the server's data.
const reopen = async (world) => {
  await world.page.goto(`${world.rolePath('Production')}?invoice=${world.fabricInvoice}`);
  await world.page.waitForLoadState('networkidle');
  await expect(world.page.locator('.department-status').first()).toBeVisible({ timeout: 20000 });
};

Given('the fabric is chosen on the job before it is released', function () { this.chooseFabricFirst = true; });

Given('the Inventory Manager has allocated {int} yards of one fabric to an order', async function (yards) {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVFAB${stamp}`;
  const customer = `Fabric Customer ${stamp}`;
  const owner = await this.api('Owner');
  const inventory = await this.api('Inventory Manager');

  const makeFabric = async (name, quantity) => {
    const created = await inventory.post(`${API_URL}/oms/fabrics`, { data: { name, type: 'Fabric', unit: 'yards', quantity, store: 'lekki', lowStockThreshold: 1 } });
    const body = await created.json();
    expect(created.status(), body?.message).toBe(201);
    return body.data.fabric.id;
  };
  this.firstFabricName = `Wrong Cloth ${stamp}`;
  this.otherFabricName = `Right Cloth ${stamp}`;
  this.firstFabric = await makeFabric(this.firstFabricName, 20);
  this.otherFabric = await makeFabric(this.otherFabricName, 10);
  this.allocatedYards = yards;

  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(department, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `fab.${stamp}@twif.test`, phone: `0841${stamp}0` },
      items: [{ description: 'Fabric suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `fab.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Fabric suit', customer, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Fabric suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  const sheetBody = await sheet.json().catch(() => ({}));
  expect(sheet.ok(), JSON.stringify(sheetBody)).toBe(true);
  this.fabricToken = sheetBody?.data?.orderSheet?.trackingToken || sheetBody?.data?.trackingToken;
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, { data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name] }] } });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  this.fabricInvoice = invoiceNumber;
  if (!this.fabricToken) this.fabricToken = (await readOrder(this)).trackingToken;
  expect(this.fabricToken, 'the order sheet has no tracking token').toBeTruthy();

  // As on a real job, Production chooses the fabric on the garment before
  // Inventory releases it, so the choice is on the job when it is released.
  if (this.chooseFabricFirst) {
    const chosen = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/fabrics`, {
      data: { items: [{ index: 0, fabrics: [{ fabricId: this.firstFabric, quantity: yards, departmentKey: department.key }] }] },
    });
    expect(chosen.ok(), JSON.stringify(await chosen.json().catch(() => ({})))).toBe(true);
  }
  const allocated = await inventory.post(`${API_URL}/oms/fabrics/allocate`, {
    data: { trackingToken: this.fabricToken, itemIndex: 0, itemName: 'Fabric suit', tailorName: ACCOUNTS.Tailor.name, fabrics: [{ fabricId: this.firstFabric, quantity: yards }] },
  });
  expect(allocated.ok(), JSON.stringify(await allocated.json().catch(() => ({})))).toBe(true);
  this.stockAfterAllocation = { first: await stockOf(this, this.firstFabric), other: await stockOf(this, this.otherFabric) };
  expect(this.stockAfterAllocation.first).toBe(20 - yards);
  await owner.dispose(); await manager.dispose(); await inventory.dispose();
});

When('I open that order in Production', async function () {
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.fabricInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.locator('.fabric-correction').first()).toBeVisible({ timeout: 20000 });
});

When('I remove the allocated fabric', async function () {
  await this.page.getByRole('button', { name: 'Remove fabric', exact: true }).click();
  await this.page.getByRole('button', { name: 'Confirm remove', exact: true }).click();
  await expect(this.page.locator('.fabric-correction')).toHaveCount(0, { timeout: 15000 });
});

When('I replace it with {int} yards of the other fabric', async function (yards) {
  await this.page.getByRole('button', { name: 'Change fabric', exact: true }).click();
  await this.page.getByLabel('Replacement fabric', { exact: true }).selectOption(this.otherFabric);
  await this.page.getByLabel('Quantity of replacement fabric').fill(String(yards));
  this.replacedYards = yards;
  await this.page.getByRole('button', { name: 'Replace fabric', exact: true }).click();
  await expect(this.page.locator('.fabric-correction').getByText(this.otherFabricName)).toBeVisible({ timeout: 15000 });
});

Then('that fabric should be back in stock', async function () {
  expect(await stockOf(this, this.firstFabric)).toBe(20);
});
Then('the first fabric should be back in stock', async function () {
  expect(await stockOf(this, this.firstFabric)).toBe(20);
});
Then('the other fabric should have {int} yards less in stock', async function (yards) {
  expect(await stockOf(this, this.otherFabric)).toBe(10 - yards);
});
Then('the order should have no allocation records for it', async function () {
  expect(await allocationsFor(this)).toHaveLength(0);
});
Then('the order should record only the other fabric', async function () {
  const rows = await allocationsFor(this);
  expect(rows.map((row) => row.fabricName)).toEqual([this.otherFabricName]);
  const item = (await readOrder(this)).orderSheet.items[0];
  expect(item.fabricAllocated).toBe(true);
  expect(item.fabricAllocations.map((line) => line.name)).toEqual([this.otherFabricName]);
  expect(item.fabrics.map((line) => line.name)).toEqual([this.otherFabricName]);
});
Then('the job sheet should show the other fabric as allocated', async function () {
  await reopen(this);
  await expect(this.page.locator('.fabric-correction').getByText(this.otherFabricName)).toBeVisible({ timeout: 20000 });
  await expect(this.page.locator('.fabric-correction').getByText(this.firstFabricName)).toHaveCount(0);
});
Then('the garment should show no fabric released', async function () {
  const item = (await readOrder(this)).orderSheet.items[0];
  expect(item.fabricAllocated).toBeFalsy();
  expect(item.fabrics || []).toHaveLength(0);
  expect(item.fabricAllocations || []).toHaveLength(0);
  await reopen(this);
  await expect(this.page.locator('.fabric-correction')).toHaveCount(0);
});

When('the Owner tries to replace it with more of the other fabric than is held', async function () {
  const owner = await this.api('Owner');
  this.attempt = await owner.post(`${API_URL}/oms/fabrics/allocate`, {
    data: { trackingToken: this.fabricToken, itemIndex: 0, itemName: 'Fabric suit', override: true, fabrics: [{ fabricId: this.otherFabric, quantity: 500 }] },
  });
  await owner.dispose();
});
Then('the replacement should be refused', async function () {
  expect(this.attempt.status()).toBe(400);
});
Then('the first fabric should still be allocated and its stock unchanged', async function () {
  expect(await stockOf(this, this.firstFabric)).toBe(this.stockAfterAllocation.first);
  expect(await stockOf(this, this.otherFabric)).toBe(this.stockAfterAllocation.other);
  const rows = await allocationsFor(this);
  expect(rows.map((row) => row.fabricName)).toEqual([this.firstFabricName]);
  expect((await readOrder(this)).orderSheet.items[0].fabricAllocated).toBe(true);
});

When('the {word} tries to replace or remove it through the API', async function (role) { await tryBoth(this, role); });
When('the {word} {word} tries to replace or remove it through the API', async function (a, b) { await tryBoth(this, `${a} ${b}`); });
async function tryBoth(world, role) {
  const client = await world.api(role);
  world.replaceAttempt = await client.post(`${API_URL}/oms/fabrics/allocate`, {
    data: { trackingToken: world.fabricToken, itemIndex: 0, itemName: 'Fabric suit', override: true, fabrics: [{ fabricId: world.otherFabric, quantity: 1 }] },
  });
  world.removeAttempt = await client.post(`${API_URL}/oms/fabrics/allocate/release`, { data: { trackingToken: world.fabricToken, itemIndex: 0 } });
  await client.dispose();
}
Then('both requests should be refused as not allowed', async function () {
  expect(this.replaceAttempt.status()).toBe(403);
  expect(this.removeAttempt.status()).toBe(403);
});

// The cross beside a fabric on a released job: it works for the Owner and Admin
// and is not shown to anyone else.
When('I revoke the allocated fabric with the cross beside it', async function () {
  this.page.once('dialog', (dialog) => dialog.accept());
  await this.page.locator('.department-fabric-picker').getByRole('button', { name: /^Revoke / }).first().click();
  await expect(this.page.locator('.fabric-correction')).toHaveCount(0, { timeout: 15000 });
});

When('I open that order in Production without correction tools', async function () {
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.fabricInvoice}`);
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.locator('.department-fabric-picker').first()).toBeVisible({ timeout: 20000 });
});

Then('there should be no cross to remove or revoke the allocated fabric', async function () {
  await expect(this.page.locator('.department-fabric-picker').getByRole('button', { name: /^(Remove|Revoke) / })).toHaveCount(0);
  await expect(this.page.locator('.fabric-correction')).toHaveCount(0);
});

When('the Owner allocates both fabrics to it instead', async function () {
  const owner = await this.api('Owner');
  const response = await owner.post(`${API_URL}/oms/fabrics/allocate`, {
    data: { trackingToken: this.fabricToken, itemIndex: 0, itemName: 'Fabric suit', override: true, fabrics: [{ fabricId: this.firstFabric, quantity: 4 }, { fabricId: this.otherFabric, quantity: 3 }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});

When('the Owner revokes only the first fabric through the API', async function () {
  const owner = await this.api('Owner');
  const response = await owner.post(`${API_URL}/oms/fabrics/allocate/release`, {
    data: { trackingToken: this.fabricToken, itemIndex: 0, fabricKey: this.firstFabric },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});

// The order's own note of the fabric cleared (as when a sheet is edited and sent again)
// while the stock record of it is still held.
Given("the order's own record of that fabric has been reset but the allocation record remains", async function () {
  const { createRequire } = await import('node:module');
  const serverRequire = createRequire(new URL('../../../server/package.json', import.meta.url));
  serverRequire('dotenv').config({ path: new URL('../../../server/.env', import.meta.url).pathname });
  const db = serverRequire('./models');
  const invoice = await db.SentInvoice.findOne({ where: { invoiceNumber: this.fabricInvoice } });
  const payload = JSON.parse(JSON.stringify(invoice.payload));
  const item = payload.orderSheet.items[0];
  item.fabricAllocated = false;
  delete item.fabricAllocations;
  item.fabrics = [];
  invoice.set('payload', payload);
  invoice.changed('payload', true);
  await invoice.save();
  await db.sequelize.close();
});
When('the Owner approves and releases {int} yards of the same fabric to that garment', async function (yards) {
  const owner = await this.api('Owner');
  this.attempt = await owner.post(`${API_URL}/oms/fabrics/allocate`, {
    data: { trackingToken: this.fabricToken, itemIndex: 0, itemName: 'Fabric suit', tailorName: ACCOUNTS.Tailor.name, fabrics: [{ fabricId: this.firstFabric, quantity: yards }] },
  });
  await owner.dispose();
});
Then('the release should succeed and the garment should show the fabric released', async function () {
  expect(this.attempt.status(), JSON.stringify(await this.attempt.json().catch(() => ({})))).toBe(200);
  expect((await readOrder(this)).orderSheet.items[0].fabricAllocated).toBe(true);
});
