import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const sheetOf = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice).orderSheet;
};

const confirm = async (world, role, extra = {}) => {
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${world.readyToken}`, { data: { fabricConfirmed: true, ...extra } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
};

When(/^the (Production Manager|Administrator|Owner) confirms the fabric$/, async function (role) { await confirm(this, role); });
When('the Production Manager confirms the fabric while sending a made-up log', async function () {
  await confirm(this, 'Production Manager', { fabricConfirmLog: [{ action: 'Confirmed', by: 'Someone Else', role: 'owner', at: '2020-01-01T00:00:00Z' }], fabricConfirmedBy: 'Someone Else' });
});

Then(/^the confirmation log should show only (Production Manager|Administrator|Owner) confirming$/, async function (role) {
  const log = (await sheetOf(this)).fabricConfirmLog;
  expect(log).toHaveLength(1);
  expect(log[0].by).toBe(ACCOUNTS[role].name);
  expect(log[0].action).toBe('Confirmed');
});

Then(/^the fabric should read as confirmed by (Production Manager|Administrator|Owner) with a time$/, async function (role) {
  const sheet = await sheetOf(this);
  expect(sheet.fabricConfirmedBy).toBe(ACCOUNTS[role].name);
  expect(sheet.fabricConfirmedByRole).toBe(ACCOUNTS[role].role);
  expect(Number.isNaN(new Date(sheet.fabricConfirmedAt).getTime())).toBe(false);
});

Then('the log should hold only the real confirmation', async function () {
  const sheet = await sheetOf(this);
  expect(sheet.fabricConfirmLog).toHaveLength(1);
  expect(sheet.fabricConfirmLog[0].by).toBe('Tunde');
  expect(sheet.fabricConfirmedBy).toBe('Tunde');
});

When('I open the Production page for that order', async function () {
  await this.page.goto(`${this.rolePath('Production')}?invoice=${this.readyInvoice}`);
});

Then(/^the job should show the fabric confirmation log naming (\w+)$/, async function (name) {
  const log = this.page.getByTestId('fabric-confirm-log');
  await expect(log).toBeVisible({ timeout: 20000 });
  await expect(log).toContainText(name);
  await expect(log).toContainText('Confirmed');
});
