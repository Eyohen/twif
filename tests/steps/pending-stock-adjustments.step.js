import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import { API_URL } from '../support/world.js';

const stockOf = async (world, id) => {
  const owner = await world.api('Owner');
  const fabrics = (await (await owner.get(`${API_URL}/oms/fabrics`)).json())?.data?.fabrics || [];
  await owner.dispose();
  return Number(fabrics.find((fabric) => fabric.id === id)?.quantity);
};
const requestsOf = async (world, role = 'Owner') => {
  const client = await world.api(role);
  const list = (await (await client.get(`${API_URL}/oms/inventory-edit-requests`)).json())?.data?.requests || [];
  await client.dispose();
  return list;
};

const makeItem = async (world, label, stamp) => {
  const inventory = await world.api('Inventory Manager');
  const created = await inventory.post(`${API_URL}/oms/fabrics`, { data: { name: `${label} ${stamp}`, type: 'Fabric', unit: 'yards', quantity: 20, store: 'lekki', lowStockThreshold: 1 } });
  const body = await created.json();
  expect(created.status(), JSON.stringify(body)).toBe(201);
  await inventory.dispose();
  return { id: body.data.fabric.id, name: `${label} ${stamp}`, stock: 20 };
};
const send = async (world, item, action, amount) => {
  const inventory = await world.api('Inventory Manager');
  const current = Number(item.stock);
  const after = action === 'add' ? current + amount : current - amount;
  const response = await inventory.post(`${API_URL}/oms/fabrics/${item.id}/edit-requests`, {
    data: {
      proposedChanges: { stockByStore: { lekki: after } },
      adjustment: { action, amount, store: 'lekki', note: 'Count after delivery' },
      reason: `${action === 'add' ? 'Add' : 'Deduct'} ${amount} yards at Lekki: Count after delivery`,
    },
  });
  const body = await response.json();
  expect(response.status(), JSON.stringify(body)).toBe(201);
  await inventory.dispose();
  return body.data.request.id;
};

Given('the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.addItem = await makeItem(this, 'Adjust Add', stamp);
  this.deductItem = await makeItem(this, 'Adjust Deduct', stamp);
  this.addId = await send(this, this.addItem, 'add', 10);
  this.deductId = await send(this, this.deductItem, 'deduct', 2);
});
Given('the Inventory Manager has sent two additions of 5 yards for the same item', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.addItem = await makeItem(this, 'Adjust Twice', stamp);
  this.firstId = await send(this, this.addItem, 'add', 5);
  this.secondId = await send(this, this.addItem, 'add', 5);
});

When('I open My Stock Adjustments', async function () {
  await this.page.goto(`${this.rolePath('Inventory')}`);
  await this.page.getByRole('button', { name: /My Stock Adjustments/ }).click();
  await expect(this.page.getByRole('heading', { name: 'My Stock Adjustments' })).toBeVisible({ timeout: 20000 });
});
const rowFor = (world, name) => world.page.getByTestId('adjustment-row').filter({ hasText: name });

Then('both adjustments should be listed as pending with item, type, quantity, store and date', async function () {
  const add = rowFor(this, this.addItem.name);
  await expect(add).toBeVisible({ timeout: 20000 });
  await expect(add).toContainText('Addition');
  await expect(add).toContainText('+10 yards');
  await expect(add).toContainText('Lekki');
  await expect(add).toContainText(String(new Date().getFullYear()));
  await expect(add.getByTestId('adjustment-status')).toHaveText('Pending approval');
  const deduct = rowFor(this, this.deductItem.name);
  await expect(deduct).toContainText('Deduction');
  await expect(deduct).toContainText('2 yards');
  await expect(deduct.getByTestId('adjustment-status')).toHaveText('Pending approval');
});

When('I edit the addition to a deduction of 3 yards', async function () {
  await rowFor(this, this.addItem.name).getByRole('button', { name: /Edit/ }).click();
  await this.page.getByLabel('Adjustment type').selectOption('deduct');
  await this.page.getByLabel('Adjustment quantity').fill('3');
  await this.page.getByRole('button', { name: 'Save changes' }).click();
});
Then('that adjustment should read Deduction of 3 and still be pending', async function () {
  const row = rowFor(this, this.addItem.name);
  await expect(row).toContainText('Deduction', { timeout: 15000 });
  await expect(row).toContainText('3 yards');
  await expect(row.getByTestId('adjustment-status')).toHaveText('Pending approval');
  const mine = (await requestsOf(this)).find((request) => request.id === this.addId);
  expect(mine.status).toBe('Pending Owner Approval');
  expect(mine.adjustment).toMatchObject({ action: 'deduct', amount: 3 });
  expect(mine.reason).toContain('Deduct 3');
  expect(mine.proposedChanges.stockByStore.lekki).toBe(17);
});
Then('the Owner should see the updated request waiting', async function () {
  const mine = (await requestsOf(this)).find((request) => request.id === this.addId);
  expect(mine.status).toBe('Pending Owner Approval');
});

When('I recall the addition', async function () {
  await rowFor(this, this.addItem.name).getByRole('button', { name: /Recall/ }).click();
  await this.page.getByRole('button', { name: 'Recall adjustment' }).click();
});
Then('the addition should no longer be in the pending list', async function () {
  await expect(rowFor(this, this.addItem.name)).toHaveCount(0, { timeout: 15000 });
  await expect(rowFor(this, this.deductItem.name)).toHaveCount(1);
  await this.page.getByRole('tab', { name: 'All' }).click();
  await expect(rowFor(this, this.addItem.name).getByTestId('adjustment-status')).toHaveText('Recalled');
});
Then('the Owner should no longer see it waiting', async function () {
  const pending = (await requestsOf(this)).filter((request) => request.status === 'Pending Owner Approval').map((request) => request.id);
  expect(pending).not.toContain(this.addId);
  expect(pending).toContain(this.deductId);
});
Then('the Owner approving it should be refused as recalled', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}/review`, { data: { decision: 'Approved' } });
  expect(response.status()).toBe(409);
  expect((await response.json()).message).toContain('recalled');
  await owner.dispose();
});
Then('the stock should be unchanged', async function () {
  expect(await stockOf(this, this.addItem.id)).toBe(20);
});

When('the Owner approves the addition', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}/review`, { data: { decision: 'Approved' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});
Then('the stock of that item should have gone up by 10', async function () {
  expect(await stockOf(this, this.addItem.id)).toBe(30);
});
Then('the Inventory Manager changing or recalling it should be refused as already approved', async function () {
  const inventory = await this.api('Inventory Manager');
  const edit = await inventory.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}`, { data: { action: 'add', amount: 1, store: 'lekki' } });
  const recall = await inventory.post(`${API_URL}/oms/inventory-edit-requests/${this.addId}/recall`);
  expect(edit.status()).toBe(409);
  expect(recall.status()).toBe(409);
  expect((await edit.json()).message).toContain('approved');
  await inventory.dispose();
  // And the list shows it locked.
  await this.signInAs('Inventory Manager');
  await this.page.goto(`${this.rolePath('Inventory')}`);
  await this.page.getByRole('button', { name: /My Stock Adjustments/ }).click();
  await this.page.getByRole('tab', { name: 'All' }).click();
  const row = rowFor(this, this.addItem.name);
  await expect(row.getByTestId('adjustment-status')).toHaveText('Approved', { timeout: 15000 });
  await expect(row.getByRole('button')).toHaveCount(0);
  await expect(row).toContainText('Locked');
});

When('the Owner approves both', async function () {
  const owner = await this.api('Owner');
  for (const id of [this.firstId, this.secondId]) {
    const response = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${id}/review`, { data: { decision: 'Approved' } });
    expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  }
  await owner.dispose();
});

Then(/^the (Owner|Administrator|Store Manager) changing or recalling it should be refused as not allowed$/, async function (role) {
  const client = await this.api(role);
  const edit = await client.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}`, { data: { action: 'add', amount: 1, store: 'lekki' } });
  const recall = await client.post(`${API_URL}/oms/inventory-edit-requests/${this.addId}/recall`);
  expect(edit.status()).toBe(403);
  expect(recall.status()).toBe(403);
  await client.dispose();
  expect((await requestsOf(this)).find((request) => request.id === this.addId).status).toBe('Pending Owner Approval');
});

Given('the Inventory Manager sends an addition of 10 yards claiming the stock would become 9999', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.addItem = await makeItem(this, 'Adjust Forged', stamp);
  const inventory = await this.api('Inventory Manager');
  const response = await inventory.post(`${API_URL}/oms/fabrics/${this.addItem.id}/edit-requests`, {
    data: { proposedChanges: { stockByStore: { lekki: 9999 }, quantity: 9999 }, adjustment: { action: 'add', amount: 10, store: 'lekki', note: 'Delivery' }, reason: 'Add 9999 yards at Lekki: Delivery' },
  });
  const body = await response.json();
  expect(response.status(), JSON.stringify(body)).toBe(201);
  this.addId = body.data.request.id;
  await inventory.dispose();
});
Then('the request should hold the stock worked out by the server', async function () {
  const mine = (await requestsOf(this)).find((request) => request.id === this.addId);
  expect(mine.proposedChanges.stockByStore.lekki).toBe(30);
  expect(mine.proposedChanges.quantity).toBe(30);
  expect(mine.reason).toBe('Add 10 yards at Lekki Store: Delivery');
});

const secondManager = async (world) => {
  if (world.secondIm) return world.secondIm;
  const tag = Date.now().toString().slice(-7);
  const owner = await world.api('Owner');
  const created = await owner.post(`${API_URL}/oms/staff`, { data: { displayName: `Second Stock ${tag}`, fullName: `Second Stock ${tag}`, phone: `0893${tag}`, pin: 'probe26', role: 'inventory_manager', store: 'all' } });
  expect(created.status(), JSON.stringify(await created.json().catch(() => ({})))).toBe(201);
  await owner.dispose();
  const anon = await request.newContext();
  const login = await (await anon.post(`${API_URL}/oms/auth/login`, { data: { phone: `0893${tag}`, pin: 'probe26' } })).json();
  await anon.dispose();
  world.secondIm = await request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${login.data.token}` } });
  return world.secondIm;
};
Then('a second Inventory Manager changing or recalling it should be refused as not allowed', async function () {
  const client = await secondManager(this);
  const edit = await client.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}`, { data: { action: 'add', amount: 1, store: 'lekki' } });
  const recall = await client.post(`${API_URL}/oms/inventory-edit-requests/${this.addId}/recall`);
  expect(edit.status()).toBe(403);
  expect(recall.status()).toBe(403);
  expect((await requestsOf(this)).find((entry) => entry.id === this.addId).status).toBe('Pending Owner Approval');
});
Then("the second Inventory Manager's list should not include it", async function () {
  const client = await secondManager(this);
  const list = (await (await client.get(`${API_URL}/oms/inventory-edit-requests`)).json())?.data?.requests || [];
  expect(list.map((entry) => entry.id)).not.toContain(this.addId);
  await client.dispose();
});

When('the Owner opens the approval queue and then the Inventory Manager edits the addition', async function () {
  this.seen = (await requestsOf(this)).find((entry) => entry.id === this.addId);
  const inventory = await this.api('Inventory Manager');
  const edit = await inventory.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}`, { data: { action: 'add', amount: 500, store: 'lekki', note: 'Changed after viewing' } });
  expect(edit.ok(), JSON.stringify(await edit.json().catch(() => ({})))).toBe(true);
  await inventory.dispose();
});
Then('the Owner approving the version they saw should be refused as changed', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}/review`, { data: { decision: 'Approved', updatedAt: this.seen.updatedAt } });
  expect(response.status()).toBe(409);
  expect((await response.json()).message).toContain('changed');
  await owner.dispose();
  expect(await stockOf(this, this.addItem.id)).toBe(20);
});
Then('approving it again after reloading should succeed', async function () {
  const fresh = (await requestsOf(this)).find((entry) => entry.id === this.addId);
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${this.addId}/review`, { data: { decision: 'Approved', updatedAt: fresh.updatedAt } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  expect(await stockOf(this, this.addItem.id)).toBe(520);
});

Given('the Inventory Manager sent a stock request the old way, with no recorded movement', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.oldItem = await makeItem(this, 'Adjust Older', stamp);
  const inventory = await this.api('Inventory Manager');
  const response = await inventory.post(`${API_URL}/oms/fabrics/${this.oldItem.id}/edit-requests`, {
    data: { proposedChanges: { stockByStore: { lekki: 27 } }, reason: 'Add 7 yards at Lekki Store: Older style request' },
  });
  const body = await response.json();
  expect(response.status(), JSON.stringify(body)).toBe(201);
  this.oldId = body.data.request.id;
  await inventory.dispose();
});
When('I open the Inventory list', async function () {
  await this.page.goto(`${this.rolePath('Inventory')}`);
});
Then(/^the My Stock Adjustments button should show 1 or more pending$/, async function () {
  await expect(this.page.getByRole('button', { name: /My Stock Adjustments \(\d+\)/ })).toBeVisible({ timeout: 20000 });
});
Then('the older request should be listed as a pending addition of 7 yards without an Edit button', async function () {
  const row = rowFor(this, this.oldItem.name);
  await expect(row).toBeVisible({ timeout: 20000 });
  await expect(row).toContainText('Addition');
  await expect(row).toContainText('+7 yards');
  await expect(row).toContainText('Lekki Store');
  await expect(row.getByTestId('adjustment-status')).toHaveText('Pending approval');
  await expect(row.getByRole('button', { name: /Edit/ })).toHaveCount(0);
  await expect(row.getByRole('button', { name: /Recall/ })).toHaveCount(1);
});
When('I recall the older request', async function () {
  await rowFor(this, this.oldItem.name).getByRole('button', { name: /Recall/ }).click();
  await this.page.getByRole('button', { name: 'Recall adjustment' }).click();
});
Then('the older request should no longer be in the pending list', async function () {
  await expect(rowFor(this, this.oldItem.name)).toHaveCount(0, { timeout: 15000 });
  const pending = (await requestsOf(this)).filter((entry) => entry.status === 'Pending Owner Approval').map((entry) => entry.id);
  expect(pending).not.toContain(this.oldId);
});
