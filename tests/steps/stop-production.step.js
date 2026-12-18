import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const sheetOf = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice).orderSheet;
};

const stop = async (world, role, reason = 'Wrong fabric on the sheet') => {
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/jobs/${world.readyInvoice}/stop-production`, { data: { reason } });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

When('I choose Stop Production', async function () {
  await this.page.getByRole('button', { name: 'Stop Production', exact: true }).click();
});

Then('nothing should be stopped until I confirm', async function () {
  await expect(this.page.getByRole('button', { name: 'Yes, stop production' })).toBeVisible();
  expect((await sheetOf(this)).status).toBe('In Progress');
});

When(/^I give the reason "([^"]+)" and confirm$/, async function (reason) {
  this.stopReason = reason;
  await this.page.getByLabel('Reason for stopping production').fill(reason);
  await this.page.getByRole('button', { name: 'Yes, stop production' }).click();
  await expect(async () => expect((await sheetOf(this)).status).toBe('Stopped')).toPass({ timeout: 15000 });
});

When(/^the (Owner|Administrator) stops production on it$/, async function (role) {
  this.stopReason = 'Wrong fabric on the sheet';
  const result = await stop(this, role, this.stopReason);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});
Then(/^the order should be Stopped, recording (\w+), the time and the reason$/, async function (name) {
  const sheet = await sheetOf(this);
  expect(sheet.status).toBe('Stopped');
  expect(sheet.stoppedBy).toBe(name);
  expect(Number.isNaN(new Date(sheet.stoppedAt).getTime())).toBe(false);
  expect(sheet.stopReason).toBe(this.stopReason || 'Wrong fabric on the sheet');
  expect(sheet.stoppedFromStatus).toBe('In Progress');
  expect(sheet.productionLog).toHaveLength(1);
  expect(sheet.productionLog[0]).toMatchObject({ action: 'Production stopped', by: name });
});

Then('the job should no longer count as active production', async function () {
  await this.page.goto(`${this.rolePath('Production')}`);
  await this.page.getByPlaceholder(/search/i).first().fill(this.readyInvoice);
  const row = this.page.locator('.os-desktop-table tbody tr', { hasText: this.readyInvoice });
  await expect(row).toContainText('Stopped', { timeout: 15000 });
  await this.page.getByPlaceholder(/search/i).first().fill('');
  await this.page.locator('nav button[aria-pressed]', { hasText: /^In Progress/ }).click();
  await this.page.getByPlaceholder(/search/i).first().fill(this.readyInvoice);
  await expect(this.page.locator('.os-desktop-table tbody tr', { hasText: this.readyInvoice })).toHaveCount(0, { timeout: 10000 });
});

Then(/^the (Production Manager|Store Manager|Accountant|Tailor) should be refused when stopping production$/, async function (role) {
  expect((await stop(this, role)).status).toBe(403);
  expect((await sheetOf(this)).status).toBe('In Progress');
});

Then('deleting its order sheet should be refused as in production', async function () {
  const owner = await this.api('Owner');
  const response = await owner.delete(`${API_URL}/oms/invoices/${this.readyInvoice}/order-sheet`);
  expect(response.status()).toBe(409);
  expect((await response.json()).message).toMatch(/Stop it there/);
  await owner.dispose();
});

Then('the Administrator should be able to delete its order sheet', async function () {
  const admin = await this.api('Administrator');
  const response = await admin.delete(`${API_URL}/oms/invoices/${this.readyInvoice}/order-sheet`);
  expect(response.status(), JSON.stringify(await response.json().catch(() => ({})))).toBe(200);
  await admin.dispose();
  const client = await this.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  const invoice = (body.data.invoices || []).find((entry) => entry.invoiceNumber === this.readyInvoice);
  expect(invoice?.orderSheet?.status, 'the sheet is still there').toBeFalsy();
});

Then(/^the (Production Manager|Tailor) should be refused when setting it In Progress$/, async function (role) {
  const client = await this.api(role);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'In Progress' } });
  expect(response.status()).toBe(409);
  await client.dispose();
  expect((await sheetOf(this)).status).toBe('Stopped');
});

Given('an approved order that is waiting to be assigned', async function () {
  const { raiseOrder } = await import('./department-ready.step.js');
  const client = await this.api();
  // Raised and approved but never assigned or started.
  await client.dispose();
  await raiseOrder(this, { withOtherDepartment: false });
  // raiseOrder starts the job; a fresh sheet that has not started is read from the sheet's own status.
  this.waitingStatus = (await sheetOf(this)).status;
});

Then('stopping production should be refused as not in production', async function () {
  // A job that is only waiting is refused with the clear reason; one in progress is not, so
  // the check is made on the status the order has.
  if (this.waitingStatus === 'In Progress') {
    const owner = await this.api('Owner');
    const reset = await owner.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Order Sheet Confirmed' } });
    expect(reset.ok(), 'the order could not be put back to waiting').toBe(true);
    await owner.dispose();
  }
  const result = await stop(this, 'Owner');
  if ((await sheetOf(this)).status === 'Stopped') throw new Error('an order that had not entered production was stopped');
  expect(result.status).toBe(409);
  expect(result.body.message).toMatch(/not entered production|Only an order that is in production/);
});

Then('saving the sheet with a made-up collection record should change nothing', async function () {
  // An Owner: the Production Manager is refused outright once a job is Ready.
  const pm = await this.api('Owner');
  const response = await pm.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, {
    data: { collectedAt: '2020-01-01T00:00:00Z', collectedBy: 'Nobody', collectionNotifiedAt: '2020-01-01T00:00:00Z', collectionLog: [{ action: 'Collected', by: 'Nobody' }], stoppedBy: 'Nobody' },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await pm.dispose();
  const sheet = await sheetOf(this);
  expect(sheet.collectedAt).toBeUndefined();
  expect(sheet.collectedBy).toBeUndefined();
  expect(sheet.collectionNotifiedAt).toBeUndefined();
  expect(sheet.collectionLog).toBeUndefined();
  expect(sheet.stoppedBy).toBeUndefined();
});

Then('saving the sheet as Completed should be refused', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Completed' } });
  expect(response.status()).toBe(409);
  await owner.dispose();
  expect((await sheetOf(this)).status).toBe('Ready');
});

const resubmit = async (world, role, extra = {}) => {
  const sheet = await sheetOf(world);
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/jobs/${world.readyInvoice}/resubmit`, {
    data: { items: sheet.items.map((item) => ({ departments: item.departments, departmentFields: item.departmentFields, ...extra })), ...extra },
  });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

When('I open Edit & Resubmit for that order sheet', async function () {
  await this.page.goto(this.rolePath('Order Sheets'));
  await this.page.getByPlaceholder(/search/i).first().fill(this.readyInvoice);
  await this.page.getByRole('button', { name: 'Edit & Resubmit' }).first().click();
  await expect(this.page.getByRole('button', { name: 'Resubmit to Production' })).toBeVisible({ timeout: 20000 });
});

Then('the garment, quantity and fabric should be locked and the delivery date open', async function () {
  const card = this.page.locator('.os-item-card').first();
  await expect(card.getByLabel('Item / Garment')).toHaveAttribute('readonly', '');
  await expect(card.getByLabel('No. of Pieces')).toHaveAttribute('readonly', '');
  await expect(card.getByLabel('Delivery Date')).not.toHaveAttribute('readonly', '');
  await expect(card.locator('fieldset.fabric-picker select')).toBeDisabled();
});

When('I correct the design notes and delivery date and resubmit', async function () {
  this.newDelivery = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  await this.page.locator('.os-item-card').first().getByLabel('Delivery Date').fill(this.newDelivery);
  await this.page.locator('.os-item-card').first().getByLabel('Design Notes').fill('Corrected: peak lapel');
  await this.page.getByRole('button', { name: 'Resubmit to Production' }).click();
  await expect(this.page.getByText('sent to Production as a new job').first()).toBeVisible({ timeout: 20000 });
});

Then('the order should be back to Ready to Assign with the correction and no tailor', async function () {
  const sheet = await sheetOf(this);
  expect(sheet.status).toBe('Order Sheet Confirmed');
  expect(sheet.items[0].designNotes).toBe('Corrected: peak lapel');
  expect(sheet.items[0].delivery).toBe(this.newDelivery);
  expect(sheet.delivery).toBe(this.newDelivery);
  expect(sheet.items[0].tailors || []).toEqual([]);
  expect(sheet.tailor).toBe('Unassigned');
  expect(sheet.stoppedAt).toBeUndefined();
  expect(sheet.productionLog.map((entry) => entry.action)).toEqual(['Production stopped', 'Resubmitted to Production']);
});

Then('the Production Manager should see it as Ready to Assign', async function () {
  await this.signIn('Production Manager');
  await this.page.goto(this.rolePath('Production'));
  await this.page.getByPlaceholder(/search/i).first().fill(this.readyInvoice);
  await expect(this.page.locator('.os-desktop-table tbody tr', { hasText: this.readyInvoice })).toContainText('Ready to Assign', { timeout: 20000 });
});

Given("a started order the Store Manager raised themselves", async function () {
  const { raiseOrder } = await import('./department-ready.step.js');
  await raiseOrder(this, { withOtherDepartment: false, raisedBy: 'Store Manager' });
});

When('the Production Manager assigns the resubmitted order to the tailor', async function () {
  const manager = await this.api('Production Manager');
  const response = await manager.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/assignments`, {
    data: { items: [{ index: 0, tailors: [ACCOUNTS.Tailor.name] }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
  expect((await sheetOf(this)).status).toBe('Assigned');
});

Then('saving the stopped sheet directly as the Store Manager should be refused', async function () {
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { designNotes: 'around the screen' } });
  expect(response.status()).toBe(409);
  await client.dispose();
});

When('the Store Manager resubmits it asking for a different garment, quantity and fabric', async function () {
  this.beforeResubmit = await sheetOf(this);
  const result = await resubmit(this, 'Store Manager', { item: 'Something else', pieces: 9, fabric: 'Silk', fabrics: [{ name: 'Silk', quantity: 5 }] });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('the garment, quantity and fabric should be unchanged', async function () {
  const sheet = await sheetOf(this);
  const pick = (holder) => ({ item: holder.item, pieces: holder.pieces, fabric: holder.fabric, fabrics: holder.fabrics });
  expect(pick(sheet.items[0])).toEqual(pick(this.beforeResubmit.items[0]));
  expect(pick(sheet)).toEqual(pick(this.beforeResubmit));
});

Then(/^the (Store Manager|Production Manager) should be refused when resubmitting it with status (\d+)$/, async function (role, status) {
  expect((await resubmit(this, role)).status).toBe(Number(status));
});
