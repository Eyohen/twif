import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const ledgerOf = async (world, role = 'Owner') => {
  const client = await world.api(role);
  const response = await client.get(`${API_URL}/oms/fabrics/${world.firstFabric}/stock-log`);
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), movements: body?.data?.movements || [] };
};
const oldestFirst = async (world) => (await ledgerOf(world)).movements.slice().reverse();

When(/^the Inventory Manager asks to (add|deduct) (\d+) yards at Lekki for "(.+)"$/, async function (action, amount, why) {
  const inventory = await this.api('Inventory Manager');
  const current = Number((await (await (await this.api('Owner')).get(`${API_URL}/oms/fabrics/${this.firstFabric}`)).json()).data.fabric.quantity);
  const after = action === 'add' ? current + Number(amount) : current - Number(amount);
  const response = await inventory.post(`${API_URL}/oms/fabrics/${this.firstFabric}/edit-requests`, {
    data: {
      proposedChanges: { stockByStore: { lekki: after } },
      adjustment: { action, amount: Number(amount), store: 'lekki', note: why },
      reason: `${action === 'add' ? 'Add' : 'Deduct'} ${amount} yards at Lekki: ${why}`,
    },
  });
  const body = await response.json();
  expect(response.status(), JSON.stringify(body)).toBe(201);
  this.requestId = body.data.request.id;
  this.reasonsGiven = [...(this.reasonsGiven || []), why];
  await inventory.dispose();
});
const decide = async (world, role, decision) => {
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/inventory-edit-requests/${world.requestId}/review`, { data: { decision } });
  expect(response.status(), await response.text()).toBe(200);
  await client.dispose();
};
When('the Owner approves that request', async function () { await decide(this, 'Owner', 'Approved'); });
When('the Admin approves that request', async function () { await decide(this, 'Administrator', 'Approved'); });
When('the Owner rejects that request', async function () { await decide(this, 'Owner', 'Rejected'); });
When('the Owner takes the released fabric back', async function () {
  const client = await this.api('Owner');
  const response = await client.post(`${API_URL}/oms/fabrics/allocate/release`, { data: { trackingToken: this.fabricToken, itemIndex: 0 } });
  expect(response.status(), await response.text()).toBe(200);
  await client.dispose();
});

Then('the fabric balance should be {int} yards', async function (yards) {
  const client = await this.api('Owner');
  const fabric = (await (await client.get(`${API_URL}/oms/fabrics/${this.firstFabric}`)).json()).data.fabric;
  await client.dispose();
  expect(Number(fabric.quantity)).toBe(yards);
  expect(Number(fabric.stockByStore.lekki)).toBe(yards);
});
Then('the stock ledger should read, oldest first', async function (table) {
  const rows = await oldestFirst(this);
  const expected = table.hashes();
  expect(rows.length).toBe(expected.length);
  expected.forEach((want, index) => {
    const got = rows[index];
    expect(got.type, `row ${index + 1} type`).toBe(want.what);
    expect(Number(got.change), `row ${index + 1} change`).toBe(Number(want.change));
    expect(Number(got.balanceAfter), `row ${index + 1} balance`).toBe(Number(want['balance after']));
    expect(got.byName, `row ${index + 1} by`).toBe(want.by);
    expect(got.approvedBy || '', `row ${index + 1} approved by`).toBe(want['approved by'] || '');
  });
});
Then('every ledger entry should have a reason and a time', async function () {
  for (const row of await oldestFirst(this)) {
    expect(String(row.reason || '').trim().length, `${row.type} reason`).toBeGreaterThan(3);
    expect(Number.isNaN(new Date(row.createdAt).getTime()), `${row.type} time`).toBe(false);
  }
});
Then('the adjustments should carry the reasons given', async function () {
  const adjustments = (await oldestFirst(this)).filter((row) => row.type === 'adjustment');
  this.reasonsGiven.forEach((why, index) => expect(adjustments[index].reason).toContain(why));
});
Then('the ledger should say which order the fabric was used on', async function () {
  const usage = (await oldestFirst(this)).find((row) => row.type === 'usage');
  expect(usage.reference).toBe(this.fabricInvoice);
  expect(usage.reason).toContain(this.fabricInvoice);
});
Then('the stock ledger should have {int} entries', async function (count) {
  expect((await ledgerOf(this)).movements.length).toBe(count);
});
Then(/^the newest ledger entry should be a return of (\d+) by (\w+)$/, async function (amount, who) {
  const newest = (await ledgerOf(this)).movements[0];
  expect(newest.type).toBe('return');
  expect(Number(newest.change)).toBe(Number(amount));
  expect(newest.byName).toBe(who);
});
When('the {word} asks for that item\'s stock ledger', async function (role) { this.ledgerAttempt = await ledgerOf(this, role); });
When('the {word} {word} asks for that item\'s stock ledger', async function (a, b) { this.ledgerAttempt = await ledgerOf(this, `${a} ${b}`); });
Then('the ledger request should be refused as not allowed', function () { expect(this.ledgerAttempt.status).toBe(403); });

When("I open that item's page", async function () {
  await this.page.goto(`${this.rolePath('Inventory')}`);
  await this.page.waitForLoadState('networkidle');
  await this.page.getByPlaceholder(/search/i).first().fill(this.firstFabricName);
  await this.page.getByText(this.firstFabricName).first().click();
});
Then('the page should list each ledger entry with its reason, person and time', async function () {
  const table = this.page.locator('table.stock-ledger');
  await expect(table).toBeVisible({ timeout: 20000 });
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(table).toContainText('Delivery from the supplier');
  await expect(table).toContainText('Kemi');
  await expect(table).toContainText('approved by Jenni');
  await expect(table.locator('tbody tr').first().locator('td').first()).not.toBeEmpty();
});
