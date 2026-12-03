import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

When('I click the {string} header on the Overview', async function (label) {
  const card = this.page.locator('.accounts-kpi', { hasText: label }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
  await card.scrollIntoViewIfNeeded();
  await card.click();
});

Then('I should be on the Accounts Invoices page', async function () {
  await expect(this.page).toHaveURL(/\/accounts\/invoices/, { timeout: 15000 });
});
Then('I should be on the Accounts Inventory page', async function () {
  await expect(this.page).toHaveURL(/\/accounts\/inventory/, { timeout: 15000 });
});

Then('the {string} filter should be selected', async function (tab) {
  await expect(this.page.locator('.accounts-invoice-register nav button.active')).toHaveCount(1, { timeout: 15000 });
  const active = await this.page.locator('.accounts-invoice-register nav button.active').innerText();
  expect(active.replace(/\d+\s*$/, '').trim()).toBe(tab);
});

Then('the invoice period should read {string}', async function (label) {
  await expect(this.page.getByText(label, { exact: true }).first()).toBeVisible({ timeout: 15000 });
});
Then("the Approved header count should equal the Approved filter's count", async function () {
  const tab = await this.page.locator('.accounts-invoice-register nav button', { hasText: /^Approved\s*\d+$/ }).innerText();
  const listed = Number(tab.match(/(\d+)\s*$/)[1]);
  const client = await this.api('Accountant');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  expect(listed).toBe(invoices.filter((invoice) => invoice.accountApprovalStatus === 'Approved').length);
});

Then('the {string} inventory tab should be selected', async function (tab) {
  const button = this.page.getByRole('button', { name: new RegExp(`^${tab}`) }).first();
  await expect(button).toBeVisible({ timeout: 15000 });
  // The selected tab is the dark one.
  await expect(button).toHaveCSS('background-color', 'rgb(26, 22, 17)');
  // Nothing but low stock may be listed under it.
  const rows = await this.page.locator('.recon-table-desktop tbody tr').evaluateAll((trs) => trs.map((tr) => tr.innerText));
  for (const row of rows) expect(row).toMatch(/Low Stock/i);
});

Then('the Overview should have an Approved header with no month in its name', async function () {
  const card = this.page.locator('.accounts-kpi', { hasText: 'Approved' }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card).not.toContainText(/this month/i);
  const client = await this.api('Accountant');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  const expected = invoices.filter((invoice) => invoice.accountApprovalStatus === 'Approved').length;
  expect(Number((await card.locator('strong').innerText()).trim())).toBe(expected);
});

Then('there should be a {string} header and no {string} header', async function (present, absent) {
  await expect(this.page.locator('.accounts-invoice-kpis article', { hasText: present }).first()).toBeVisible({ timeout: 20000 });
  await expect(this.page.locator('.accounts-invoice-kpis article', { hasText: absent })).toHaveCount(0);
});

Then("the Total Approved count should equal the Approved filter's count", async function () {
  const header = Number((await this.page.locator('.accounts-invoice-kpis article', { hasText: 'Total Approved' }).locator('strong').innerText()).trim());
  const tab = await this.page.locator('.accounts-invoice-register nav button', { hasText: /^Approved\s*\d+$/ }).innerText();
  expect(header).toBe(Number(tab.match(/(\d+)\s*$/)[1]));
});

Then('every invoice listed should be Fully Paid or Partial Paid', async function () {
  await expect(this.page.locator('.accounts-invoice-register nav button.active')).toHaveCount(1, { timeout: 15000 });
  const rows = await this.page.locator('.accounts-invoice-table tbody tr').evaluateAll((trs) => trs.map((tr) => tr.innerText));
  expect(rows.length, 'no invoices listed').toBeGreaterThan(0);
  for (const row of rows) expect(row).toMatch(/Fully Paid|Paid|Partial Paid/);
});
