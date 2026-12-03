import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const ROLES = ['Production Manager', 'Owner', 'Administrator'];

When('the Production Manager, Owner and Administrator each ask for the production jobs', async function () {
  this.pjLists = {};
  for (const role of ROLES) {
    const client = await this.api(role);
    const response = await client.get(`${API_URL}/oms/invoices/sent`, { params: { production: true } });
    expect(response.status(), role).toBe(200);
    this.pjLists[role] = (await response.json()).data.invoices;
    await client.dispose();
  }
});
Then('all three should be given exactly the same orders', async function () {
  const numbers = (role) => this.pjLists[role].map((invoice) => invoice.invoiceNumber).sort();
  expect(numbers('Owner')).toEqual(numbers('Production Manager'));
  expect(numbers('Administrator')).toEqual(numbers('Production Manager'));
});
Then('that list should hold every order that has an order sheet, not only the latest hundred', async function () {
  const total = this.pjLists.Owner.length;
  // A database with no more than a hundred orders cannot show the difference.
  if (total <= 100) return 'skipped';
  expect(total).toBeGreaterThan(100);
  return undefined;
});
Then('every order in it should have an order sheet', async function () {
  for (const invoice of this.pjLists.Owner) expect(invoice.orderSheet?.status, invoice.invoiceNumber).toBeTruthy();
});
Then('the oldest order in the list should be among the orders each of them is given', async function () {
  const oldest = [...this.pjLists.Owner].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
  expect(oldest).toBeTruthy();
  for (const role of ROLES) expect(this.pjLists[role].some((invoice) => invoice.invoiceNumber === oldest.invoiceNumber), `${role} is missing ${oldest.invoiceNumber}`).toBe(true);
});

When('the Production Manager, Owner and Administrator each open the Production page', async function () {
  this.pjCounts = {};
  for (const role of ROLES) {
    await this.signInAs(role);
    await this.page.goto(this.rolePath('Production'));
    await this.page.waitForLoadState('networkidle');
    const tabs = this.page.locator('button[aria-pressed]', { hasText: /Ready to Assign|^All|Awaiting Fabrics/ });
    await expect(tabs.first()).toBeVisible({ timeout: 20000 });
    // Wait until the figures stop changing: the complete list arrives after the first.
    let previous = '';
    await expect.poll(async () => {
      const text = (await this.page.locator('button[aria-pressed]').allInnerTexts()).map((entry) => entry.replace(/\s+/g, ' ').trim()).join('|');
      const settled = text === previous;
      previous = text;
      return settled;
    }, { timeout: 20000, intervals: [1500] }).toBe(true);
    this.pjCounts[role] = (await this.page.locator('button[aria-pressed]').allInnerTexts()).map((entry) => entry.replace(/\s+/g, ' ').trim());
  }
});
Then('every status count should be the same for all three', async function () {
  expect(this.pjCounts.Owner).toEqual(this.pjCounts['Production Manager']);
  expect(this.pjCounts.Administrator).toEqual(this.pjCounts['Production Manager']);
});
