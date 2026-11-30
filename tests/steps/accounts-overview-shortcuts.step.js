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

Then('the list should say it is limited to the current month', async function () {
  const month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  await expect(this.page.locator('.accounts-invoice-month')).toContainText(month);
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

Then('the Approved This Month header should match the invoices approved this month', async function () {
  const client = await this.api('Accountant');
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  const now = new Date();
  const expected = invoices.filter((invoice) => {
    if (invoice.accountApprovalStatus !== 'Approved') return false;
    const at = new Date(invoice.accountApprovedAt || invoice.createdAt);
    return at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth();
  }).length;
  const card = this.page.locator('.accounts-kpi', { hasText: 'Approved (This Month)' }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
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
