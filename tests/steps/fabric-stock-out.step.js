import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const getJson = async (world, role, path) => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}${path}`)).json();
  await client.dispose();
  return body;
};
const readOrder = async (world) => {
  const invoices = (await getJson(world, 'Owner', '/oms/invoices/sent'))?.data?.invoices || [];
  return invoices.find((invoice) => invoice.invoiceNumber === world.soInvoice);
};
const alertsFor = async (world, role, event) => (
  ((await getJson(world, role, '/oms/notifications'))?.data?.notifications || [])
    .filter((entry) => entry.metadata?.event === event && entry.metadata?.fabricId === world.soFabric)
);

Given(/^an order needs (\d+) yards of a fabric that has (\d+) yards and a stock threshold of (\d+)$/, async function (needed, stock, threshold) {
  const stamp = Date.now().toString().slice(-6);
  this.soInvoice = `INVSO${stamp}`;
  const owner = await this.api('Owner');
  const inventory = await this.api('Inventory Manager');
  const manager = await this.api('Store Manager');
  const created = await inventory.post(`${API_URL}/oms/fabrics`, { data: { name: `Stock Cloth ${stamp}`, type: 'Fabric', unit: 'yards', quantity: Number(stock), store: 'lekki', lowStockThreshold: Number(threshold) } });
  const createdBody = await created.json();
  expect(created.status(), JSON.stringify(createdBody)).toBe(201);
  this.soFabric = createdBody.data.fabric.id;

  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  this.soDepartment = department.key;
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: this.soInvoice,
      customer: { name: `Stock Customer ${stamp}`, email: `so.${stamp}@twif.test`, phone: `0851${stamp}0` },
      items: [{ description: 'Stock suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `so.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber: this.soInvoice,
      orderSheet: {
        item: 'Stock suit', customer: `Stock Customer ${stamp}`, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Stock suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${this.soInvoice}/account-approval`, { data: { status: 'Approved' } });
  const chosen = await owner.patch(`${API_URL}/oms/jobs/${this.soInvoice}/fabrics`, {
    data: { items: [{ index: 0, fabrics: [{ fabricId: this.soFabric, quantity: Number(needed), departmentKey: department.key }] }] },
  });
  expect(chosen.ok(), JSON.stringify(await chosen.json().catch(() => ({})))).toBe(true);
  await owner.dispose(); await inventory.dispose(); await manager.dispose();
});

const change = async (world, action, amount) => {
  const inventory = await world.api('Inventory Manager');
  const fabric = (await getJson(world, 'Owner', `/oms/fabrics/${world.soFabric}`)).data.fabric;
  const now = Number(fabric.quantity);
  const after = action === 'add' ? now + amount : now - amount;
  const sent = await inventory.post(`${API_URL}/oms/fabrics/${world.soFabric}/edit-requests`, {
    data: {
      proposedChanges: { stockByStore: { lekki: after } },
      adjustment: { action, amount, store: 'lekki', note: 'Stock count' },
      reason: `${action === 'add' ? 'Add' : 'Deduct'} ${amount} yards at Lekki: Stock count`,
    },
  });
  const body = await sent.json();
  expect(sent.status(), JSON.stringify(body)).toBe(201);
  await inventory.dispose();
  const owner = await world.api('Owner');
  const reviewed = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${body.data.request.id}/review`, { data: { decision: 'Approved' } });
  expect(reviewed.status(), await reviewed.text()).toBe(200);
  await owner.dispose();
};
When(/^(\d+) yards are deducted and the Owner approves it$/, async function (amount) { await change(this, 'deduct', Number(amount)); });
When(/^(\d+) yards are added and the Owner approves it$/, async function (amount) { await change(this, 'add', Number(amount)); });

Then('the order should not be held for fabric', async function () {
  expect((await readOrder(this)).orderSheet.fabricHold || null).toBeNull();
});
Then(/^the order should be held for fabric, saying (\d+) yards are needed and (\d+) are in stock$/, async function (needed, stock) {
  const hold = (await readOrder(this)).orderSheet.fabricHold;
  expect(hold, 'the order should be held').toBeTruthy();
  expect(hold.reason).toContain(`${needed} yards needed, ${stock} in stock`);
});
Then('the Inventory Manager, Admin and Owner should each have a low-stock alert for that fabric', async function () {
  for (const role of ['Inventory Manager', 'Administrator', 'Owner']) {
    expect((await alertsFor(this, role, 'low_stock')).length, `${role} low-stock alert`).toBeGreaterThan(0);
  }
});
Then('the Inventory Manager, Admin and Owner should each have a stock-out alert for that fabric', async function () {
  for (const role of ['Inventory Manager', 'Administrator', 'Owner']) {
    expect((await alertsFor(this, role, 'stock_out')).length, `${role} stock-out alert`).toBeGreaterThan(0);
  }
});
Then('the Production Manager should not have a stock-out alert for it', async function () {
  expect((await alertsFor(this, 'Production Manager', 'stock_out')).length).toBe(0);
});
Then('the Production Manager should have a stock-out alert for it', async function () {
  expect((await alertsFor(this, 'Production Manager', 'stock_out')).length).toBeGreaterThan(0);
});
Then(/^the Owner should have exactly (\d+) low-stock alert for that fabric$/, async function (count) {
  expect((await alertsFor(this, 'Owner', 'low_stock')).length).toBe(Number(count));
});

const startOrder = async (world) => {
  const client = await world.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/jobs/${world.soInvoice}/assignments`, { data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name] }] } });
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};
Then('the Production Manager should be refused when starting that order', async function () {
  const result = await startOrder(this);
  expect(result.status, JSON.stringify(result.body)).toBe(409);
  expect(result.body.message).toMatch(/Fabric (short|out of stock)/);
});
Then('the Production Manager should be able to start that order', async function () {
  const result = await startOrder(this);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

When('the Owner opens the held order in Production', async function () {
  await this.signInAs('Owner');
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.soInvoice}`);
  await this.page.waitForLoadState('networkidle');
});
Then('that order should be listed as held for fabric', async function () {
  await expect(this.page.getByText(/Fabric short: Stock Cloth/).first()).toBeVisible({ timeout: 20000 });
});
