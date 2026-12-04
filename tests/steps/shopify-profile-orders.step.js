import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { webhook } from './customer-phone-match.step.js';

const seven = () => String(Math.floor(Math.random() * 9000000) + 1000000);

When(/^Shopify sends (\d+) paid orders for one customer$/, async function (count) {
  this.local = `0803${seven()}`;
  this.profileName = `Many Orders ${this.local}`;
  const base = 660000000 + Math.floor(Math.random() * 9000000);
  const customer = { id: base, first_name: 'Many', last_name: `Orders ${this.local}`, email: `many${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` };
  this.profileOrders = [];
  for (let n = 1; n <= Number(count); n += 1) {
    const id = base + n;
    const name = `#MANY${id}`;
    this.profileOrders.push(name);
    const status = await webhook('orders', {
      id, name, total_price: String(1000 * n), subtotal_price: String(1000 * n), currency: 'NGN', financial_status: 'paid', source_name: 'web',
      created_at: new Date(Date.now() - n * 3600000).toISOString(), customer,
      line_items: [{ title: `Many Item ${n}`, quantity: 1, price: String(1000 * n) }],
    });
    expect(status).toBe(200);
  }
});

When("I open the customer's profile from the Customers page", async function () {
  await this.page.goto(this.rolePath('Customers'));
  await this.page.getByPlaceholder('Search customers...').fill(this.profileName);
  const row = this.page.locator('.os-customers-table-wrap tbody tr', { hasText: this.profileName });
  await expect(row).toBeVisible({ timeout: 20000 });
  await row.getByRole('button', { name: /view profile/i }).click();
});

const card = (world) => world.page.locator('.os-card', { hasText: 'Ready-to-Wear (Shopify)' }).first();
Then('the Shopify card should say it holds {int} orders', async function (count) {
  await expect(card(this)).toContainText(`${count} orders from the online store`, { timeout: 20000 });
});
Then('the first page should list {int} of them with a page 2 to go to', async function (shown) {
  await expect(card(this).getByText(/^#MANY/)).toHaveCount(shown);
  await expect(card(this).getByRole('button', { name: '2', exact: true })).toBeVisible();
});
When('I go to page 2 of the Shopify orders', async function () {
  await card(this).getByRole('button', { name: '2', exact: true }).click();
});
Then('the second page should list the remaining {int}', async function (shown) {
  await expect(card(this).getByText(/^#MANY/)).toHaveCount(shown);
  await expect(card(this)).toContainText('Showing 5–6 of 6 orders');
});

When(/^Shopify sends orders for (\d+) different products$/, async function (count) {
  const tag = Date.now().toString().slice(-6);
  const id = 770000000 + Math.floor(Math.random() * 9000000);
  this.local = `0803${seven()}`;
  this.productTitles = Array.from({ length: Number(count) }, (_, n) => `Top Product ${tag}-${n + 1}`);
  const status = await webhook('orders', {
    id, name: `#TOP${id}`, total_price: '100000', subtotal_price: '100000', currency: 'NGN', financial_status: 'paid', source_name: 'web',
    created_at: new Date().toISOString(),
    customer: { id: id + 1, first_name: 'Top', last_name: `Products ${this.local}`, email: `top${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` },
    // Quantities that grow with the clock, so they outrank products from earlier runs today.
    line_items: this.productTitles.map((title, n) => ({ title, quantity: Math.floor(Date.now() / 1000) - n, price: '0.01' })),
  });
  expect(status).toBe(200);
});
Then('the figures should name ten top products', async function () {
  const client = await this.api('Owner');
  const day = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  const { metrics } = (await (await client.get(`${API_URL}/oms/shopify/metrics`, { params: { from: day, to: day } })).json()).data;
  await client.dispose();
  expect(metrics.topProducts).toHaveLength(10);
  // Ranked by quantity, so the ten largest of the eleven sent are the ones named.
  expect(metrics.topProducts.map((product) => product.title)).toEqual(this.productTitles.slice(0, 10));
});
Then('the page should list ten top products', async function () {
  const rows = this.page.locator('.shopify-product-row');
  await expect(rows).toHaveCount(10, { timeout: 20000 });
  const names = await rows.locator('span:first-child').allInnerTexts();
  expect(names).toEqual(this.productTitles.slice(0, 10));
});

Then('the Shopify card should show their total in Naira as {string}', async function (amount) {
  await expect(card(this).getByTestId('shopify-orders-total')).toContainText(`₦${amount}`, { timeout: 20000 });
});
Then('the Recent Orders card should show a total in Naira', async function () {
  await expect(this.page.getByTestId('bespoke-orders-total')).toContainText('₦', { timeout: 20000 });
});
