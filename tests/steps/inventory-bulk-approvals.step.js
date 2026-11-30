import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const listRequests = async (world) => {
  const client = await world.api('Owner');
  const requests = (await (await client.get(`${API_URL}/oms/inventory-edit-requests`)).json())?.data?.requests || [];
  await client.dispose();
  return requests;
};
const statusOf = async (world, id) => (await listRequests(world)).find((request) => request.id === id)?.status;

Given('three inventory edit requests are waiting and one other has already been approved', async function () {
  const stamp = Date.now().toString().slice(-6);
  const inventory = await this.api('Inventory Manager');
  const owner = await this.api('Owner');
  this.bulk = [];
  for (let index = 0; index < 4; index += 1) {
    const name = `Bulk Cloth ${index} ${stamp}`;
    const created = await inventory.post(`${API_URL}/oms/fabrics`, { data: { name, type: 'Fabric', unit: 'yards', quantity: 5, store: 'lekki', lowStockThreshold: 1 } });
    const fabricId = (await created.json()).data.fabric.id;
    const request = await inventory.post(`${API_URL}/oms/fabrics/${fabricId}/edit-requests`, { data: { proposedChanges: { lowStockThreshold: 10 + index }, reason: 'Bulk approval test' } });
    const body = await request.json();
    expect(request.status(), JSON.stringify(body)).toBe(201);
    this.bulk.push({ name, fabricId, id: body.data.request.id });
  }
  // The fourth was decided earlier, so it must not be selectable.
  this.reviewedEarlier = this.bulk.pop();
  const reviewed = await owner.patch(`${API_URL}/oms/inventory-edit-requests/${this.reviewedEarlier.id}/review`, { data: { decision: 'Approved' } });
  expect(reviewed.ok()).toBe(true);
  await inventory.dispose();
  await owner.dispose();
});

When('I open Inventory Approvals', async function () {
  await this.page.goto(`${this.rolePath('Inventory')}?tab=approvals`);
  await expect(this.page.getByRole('heading', { name: 'Inventory Approvals' })).toBeVisible({ timeout: 20000 });
});

const rowOf = (world, entry) => world.page.locator('table tbody tr', { hasText: entry.name }).first();

Then('no request should have a checkbox yet', async function () {
  await expect(rowOf(this, this.bulk[0])).toBeVisible({ timeout: 15000 });
  await expect(this.page.locator('table tbody input[type="checkbox"]')).toHaveCount(0);
});
When('I tick Select Multiple', async function () {
  await this.page.getByLabel('Select Multiple').check();
});
Then('only the three waiting requests should have checkboxes', async function () {
  for (const entry of this.bulk) await expect(rowOf(this, entry).locator('input[type="checkbox"]')).toHaveCount(1);
  await expect(rowOf(this, this.reviewedEarlier)).toBeVisible();
  await expect(rowOf(this, this.reviewedEarlier).locator('input[type="checkbox"]')).toHaveCount(0);
});
When('I select the first two waiting requests', async function () {
  await rowOf(this, this.bulk[0]).locator('input[type="checkbox"]').check();
  await rowOf(this, this.bulk[1]).locator('input[type="checkbox"]').check();
});
Then('Approve Selected and Reject Selected should be offered beside Select Multiple', async function () {
  const bar = this.page.locator('.approvals-bulk-bar');
  await expect(bar.getByRole('button', { name: /^Approve Selected/ })).toBeEnabled();
  await expect(bar.getByRole('button', { name: /^Reject Selected/ })).toBeEnabled();
  await expect(bar.getByLabel('Select Multiple')).toBeVisible();
});
When('I click Approve Selected', async function () { await this.page.getByRole('button', { name: /^Approve Selected/ }).click(); });
When('I click Reject Selected', async function () { await this.page.getByRole('button', { name: /^Reject Selected/ }).click(); });
Then('a confirmation should say it is approving 2 requests', async function () {
  const dialog = this.page.getByRole('alertdialog', { name: 'Approve 2 requests?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('approving 2');
});
Then('a confirmation should say it is rejecting 2 requests', async function () {
  const dialog = this.page.getByRole('alertdialog', { name: 'Reject 2 requests?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('rejecting 2');
});
When('I cancel the confirmation', async function () {
  await this.page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(this.page.getByRole('alertdialog')).toHaveCount(0);
});
When('I confirm the decision', async function () {
  await this.page.getByRole('alertdialog').getByRole('button', { name: /^(Approve|Reject)/ }).click();
  await expect(this.page.getByRole('alertdialog')).toHaveCount(0);
  await this.page.waitForTimeout(1500);
});
Then('all three requests should still be waiting', async function () {
  for (const entry of this.bulk) expect(await statusOf(this, entry.id)).toBe('Pending Owner Approval');
});
Then('only the two selected requests should have been rejected', async function () {
  expect(await statusOf(this, this.bulk[0].id)).toBe('Rejected');
  expect(await statusOf(this, this.bulk[1].id)).toBe('Rejected');
});
Then('the third request should still be waiting', async function () {
  expect(await statusOf(this, this.bulk[2].id)).toBe('Pending Owner Approval');
});

When('I click Approve on the third request', async function () {
  await rowOf(this, this.bulk[2]).getByRole('button', { name: 'Approve', exact: true }).click();
});
Then('a confirmation should ask whether to approve this request', async function () {
  await expect(this.page.getByRole('alertdialog', { name: 'Approve this request?' })).toBeVisible();
});
Then('the third request should have been approved', async function () {
  await expect.poll(() => statusOf(this, this.bulk[2].id), { timeout: 15000 }).toBe('Approved');
});
