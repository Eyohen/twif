import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const expectedFor = async (world, roleName, tab) => {
  const client = await world.api(roleName);
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  const flaggedPayment = (invoice) => (invoice.paymentHistory || []).some((entry) => entry?.reviewStatus === 'Flagged');
  const matches = {
    All: () => true,
    'All Invoices': () => true,
    'Fully Paid': (i) => i.paymentStatus === 'Fully Paid',
    'Partial Paid': (i) => i.paymentStatus === 'Partial Paid',
    'Awaiting Payment': (i) => ['Unpaid', 'Not Paid', 'Awaiting Payment'].includes(i.paymentStatus),
  }[tab];
  const list = invoices.filter(matches);
  void flaggedPayment;
  return { count: list.length, total: Math.round(list.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0)) };
};

const digits = (text) => Number(String(text).replace(/[^\d.]/g, '').split('.')[0] || 0);

When('I choose the {string} invoice tab', async function (label) {
  await this.page.locator('.os-filter-pills button', { hasText: new RegExp(`^${label}`) }).first().click();
  await this.page.waitForTimeout(300);
});

Then('the Total Invoice summary should match the {string} tab', async function (tab) {
  const roleName = this.role === 'Administrator' ? 'Administrator' : this.role;
  const expected = await expectedFor(this, roleName, tab);
  const card = this.page.locator('.store-invoice-kpis article.is-summary');
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('strong')).toHaveText(String(expected.count));
  expect(digits((await card.locator('small').innerText()).split('·')[0])).toBe(expected.total);
});

Then('the banner should scroll sideways', async function () {
  const banner = this.page.locator('.store-invoice-kpis');
  const style = await banner.evaluate((node) => getComputedStyle(node).overflowX);
  expect(['auto', 'scroll']).toContain(style);
  // Every card keeps its width: nothing is squeezed to fit.
  const widths = await banner.locator('article').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));
  for (const width of widths) expect(width).toBeGreaterThan(200);
});

When("I choose the Accountant's {string} invoice tab", async function (label) {
  await this.page.locator('.accounts-invoice-register nav button', { hasText: new RegExp(`^${label}`) }).first().click();
  await this.page.waitForTimeout(300);
});

Then("the Accountant's Total Invoice summary should match the {string} tab", async function (tab) {
  const expected = await expectedFor(this, 'Accountant', tab);
  const card = this.page.locator('.accounts-invoice-kpis article', { hasText: 'Total Invoice' }).first();
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('strong')).toHaveText(String(expected.count));
  expect(digits(await card.locator('p').innerText())).toBe(expected.total);
});

Then("the Accountant's banner should scroll sideways", async function () {
  const style = await this.page.locator('.accounts-invoice-kpis').evaluate((node) => getComputedStyle(node).overflowX);
  expect(['auto', 'scroll']).toContain(style);
});
