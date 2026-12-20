import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const sheetOf = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice).orderSheet;
};

const added = (first) => ({
  isNew: true, item: 'Added trousers', pieces: 2, delivery: '2027-01-20',
  departments: first.departments, departmentFields: first.departmentFields, designNotes: 'Added by correction',
});

const resubmit = async (world, role, build) => {
  const sheet = await sheetOf(world);
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/jobs/${world.readyInvoice}/resubmit`, { data: { items: build(sheet) } });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

const keep = (sheet) => sheet.items.map((item, index) => ({ sourceIndex: index, departments: item.departments, departmentFields: item.departmentFields }));

When(/^the (Owner|Administrator) resubmits it adding a garment and taking the first garment off$/, async function (role) {
  const result = await resubmit(this, role, (sheet) => [added(sheet.items[0])]);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

When('the Owner resubmits it adding a garment', async function () {
  const result = await resubmit(this, 'Owner', (sheet) => [...keep(sheet), added(sheet.items[0])]);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('the order sheet should list only the added garment, back to Ready to Assign', async function () {
  const sheet = await sheetOf(this);
  expect(sheet.status).toBe('Order Sheet Confirmed');
  expect(sheet.items.map((item) => item.item)).toEqual(['Added trousers']);
  expect(sheet.items[0].pieces).toBe(2);
  expect(sheet.tailor).toBe('Unassigned');
});

Then(/^the order sheet should list (\d+) garments$/, async function (count) {
  const sheet = await sheetOf(this);
  expect(sheet.items).toHaveLength(Number(count));
  expect(sheet.items.at(-1).item).toBe('Added trousers');
});

Then(/^the activity record should show who added and who took off a garment, and when, for (\w+)$/, async function (name) {
  const sheet = await sheetOf(this);
  const entries = sheet.productionLog.filter((entry) => /garment/i.test(entry.action));
  expect(entries.map((entry) => entry.action.split(':')[0])).toEqual(['Removed garment', 'Added garment']);
  for (const entry of entries) {
    expect(entry.by).toBe(name);
    expect(Number.isNaN(Date.parse(entry.at))).toBe(false);
  }
  expect(entries[1].action).toContain('Added trousers × 2');
  expect(sheet.itemChanges.map((entry) => entry.kind)).toEqual(['removed', 'added']);
});

Then('resubmitting it with no garments should be refused', async function () {
  const result = await resubmit(this, 'Owner', () => []);
  expect(result.status).toBe(400);
});

Then('the Store Manager adding a garment on resubmit should be refused', async function () {
  const result = await resubmit(this, 'Store Manager', (sheet) => [...keep(sheet), added(sheet.items[0])]);
  expect(result.status, JSON.stringify(result.body)).toBe(403);
  expect(result.body.message).toMatch(/Owner or Admin/);
  expect((await sheetOf(this)).status).toBe('Stopped');
});

const patchWithAddedGarment = async (world, role) => {
  const sheet = await sheetOf(world);
  const first = sheet.items[0];
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.readyToken}`, {
    data: { items: [...sheet.items, { item: 'Added shirt', pieces: 1, delivery: first.delivery, departments: first.departments, departmentFields: first.departmentFields, fabrics: [] }] },
  });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

When('the Owner adds a garment by editing the order sheet', async function () {
  const result = await patchWithAddedGarment(this, 'Owner');
  expect(result.status, JSON.stringify(result.body)).toBeLessThan(300);
});

Then('the activity record should show the Owner added a garment', async function () {
  const sheet = await sheetOf(this);
  const entry = sheet.productionLog.find((line) => /Added garment: Added shirt/.test(line.action));
  expect(entry, JSON.stringify(sheet.productionLog)).toBeTruthy();
  expect(entry.by).toBe('Jenni');
  expect(sheet.itemChanges.at(-1).kind).toBe('added');
});

Then('the Store Manager adding a garment by editing the order sheet should be refused', async function () {
  const before = (await sheetOf(this)).items.length;
  const result = await patchWithAddedGarment(this, 'Store Manager');
  expect(result.status, JSON.stringify(result.body)).toBe(403);
  expect((await sheetOf(this)).items).toHaveLength(before);
});
