import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { webhook } from './customer-phone-match.step.js';

const KEYS = { Bespoke: 'rtw', Shopify: 'shopify', 'Bespoke/Shopify': 'both' };
const seven = () => String(Math.floor(Math.random() * 9000000) + 1000000);

const listed = async (world) => {
  const client = await world.api('Owner');
  const list = (await (await client.get(`${API_URL}/oms/customers`)).json()).data.customers;
  await client.dispose();
  return list;
};
const byNumber = (list, local) => list.filter((entry) => String(entry.phone || '').replace(/\D/g, '').slice(-10) === local.slice(-10));

When('Shopify sends a customer who is not on the platform', async function () {
  this.local = `0803${seven()}`;
  this.shopifyName = `Only Shopify ${this.local}`;
  const id = 220000000 + Math.floor(Math.random() * 9000000);
  const status = await webhook('customers', { id, first_name: 'Only', last_name: `Shopify ${this.local}`, email: `only${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` });
  expect(status).toBe(200);
});

Then('that customer should read {string} as their source', async function (label) {
  const matches = byNumber(await listed(this), this.local);
  expect(matches).toHaveLength(1);
  expect(matches[0].source).toBe(KEYS[label]);
});
Then('that Shopify customer should read {string} as their source', async function (label) {
  const matches = byNumber(await listed(this), this.local);
  expect(matches).toHaveLength(1);
  expect(matches[0].source).toBe(KEYS[label]);
});

When('I search the customers for that Shopify customer', async function () {
  await this.page.getByPlaceholder('Search customers...').fill(this.shopifyName);
});
const row = (world) => world.page.locator('.os-customers-table-wrap tbody tr', { hasText: world.shopifyName });
Then('the customers list should show {string} for that customer', async function (label) {
  await expect(row(this)).toBeVisible({ timeout: 20000 });
  await expect(row(this).locator('td').nth(2)).toHaveText(label);
});
When('I filter customers by source {string}', async function (label) {
  await this.page.getByLabel('Filter by source').selectOption({ label });
});
Then('the customers list should not show that customer', async function () {
  await expect(row(this)).toHaveCount(0, { timeout: 15000 });
});
