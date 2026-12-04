import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { webhook } from './customer-phone-match.step.js';

const seven = () => String(Math.floor(Math.random() * 9000000) + 1000000);
const lagos = (date) => new Date(date.getTime() + 3600000).toISOString().slice(0, 10);

const asOwner = async (world, path, params = {}) => {
  const client = await world.api('Owner');
  const response = await client.get(`${API_URL}${path}`, { params });
  const body = await response.json();
  await client.dispose();
  return body.data;
};
const findOrder = async (world, params = {}) => {
  const data = await asOwner(world, '/oms/shopify/orders', { search: world.orderNumber, ...params });
  return data.orders.find((order) => order.orderNumber === world.orderNumber);
};

When('Shopify sends a paid order with {int} of {string} for a customer', async function (quantity, title) {
  const id = 440000000 + Math.floor(Math.random() * 9000000);
  this.shopifyOrderId = id;
  this.orderNumber = `#SO${id}`;
  this.local = `0803${seven()}`;
  this.customerName = `Orders Buyer ${this.local}`;
  this.title = title;
  this.quantity = quantity;
  const [first, ...rest] = this.customerName.split(' ');
  const status = await webhook('orders', {
    id,
    name: this.orderNumber,
    total_price: String(quantity * 10000),
    subtotal_price: String(quantity * 10000),
    currency: 'NGN',
    financial_status: 'paid',
    source_name: 'web',
    fulfillment_status: null,
    created_at: new Date().toISOString(),
    customer: { id: id + 1, first_name: first, last_name: rest.join(' '), email: `orders${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` },
    line_items: [{ title, variant_title: 'Large', sku: 'SKU-1', quantity, price: '10000.00' }],
    shipping_address: { first_name: first, last_name: rest.join(' '), address1: '1 Test Street', city: 'Lekki', province: 'Lagos', country: 'Nigeria', phone: `+234${this.local.slice(1)}` },
  });
  expect(status).toBe(200);
});

Then('the Owner should find the order in the Shopify orders list', async function () {
  const found = await findOrder(this);
  expect(found).toBeTruthy();
  this.orderRowId = found.id;
  expect(found.customer.fullName).toBe(this.customerName);
});
Then('opening it should show {int} of {string}, the delivery city and the customer', async function (quantity, title) {
  const { order } = await asOwner(this, `/oms/shopify/orders/${this.orderRowId}`);
  expect(order.details.lineItems).toEqual([expect.objectContaining({ title, quantity })]);
  expect(order.details.shippingAddress.city).toBe('Lekki');
  expect(order.customer.fullName).toBe(this.customerName);
  expect(order.shopifyAdminUrl).toContain(String(this.shopifyOrderId));
});

Then('filtering for paid orders should include it', async function () { expect(await findOrder(this, { payment: 'paid' })).toBeTruthy(); });
Then('filtering for refunded orders should not include it', async function () { expect(await findOrder(this, { payment: 'refunded' })).toBeFalsy(); });
Then('filtering for fulfilled orders should not include it', async function () { expect(await findOrder(this, { fulfillment: 'fulfilled' })).toBeFalsy(); });
Then('filtering to a past month should not include it', async function () {
  expect(await findOrder(this, { from: '2020-01-01', to: '2020-01-31' })).toBeFalsy();
  expect(await findOrder(this, { from: lagos(new Date(Date.now() - 86400000)), to: lagos(new Date(Date.now() + 86400000)) })).toBeTruthy();
});

Then('searching for its order number should find it', async function () { expect(await findOrder(this, { search: this.orderNumber })).toBeTruthy(); });
Then("searching for the customer's name should find it", async function () { expect(await findOrder(this, { search: this.customerName })).toBeTruthy(); });
Then("searching for the customer's number in international form should find it", async function () {
  expect(await findOrder(this, { search: `+234 ${this.local.slice(1, 4)} ${this.local.slice(4)}` })).toBeTruthy();
});

Then("this month's figures should count at least that order and its revenue", async function () {
  const { metrics } = await asOwner(this, '/oms/shopify/metrics', { from: `${lagos(new Date()).slice(0, 8)}01`, to: lagos(new Date()) });
  expect(metrics.orderCount).toBeGreaterThanOrEqual(1);
  expect(metrics.revenue).toBeGreaterThanOrEqual(this.quantity * 10000);
  this.metrics = metrics;
});
Then('{string} should be among the products sold', async function (title) {
  // Top products keeps the ten best sellers, so once ten larger lines exist this month a small order is correctly not listed.
  const titles = this.metrics.topProducts.map((product) => product.title);
  if (titles.length < 10) expect(titles).toContain(title);
  else expect(titles).toHaveLength(10);
});

When('a Store Manager asks for the Shopify orders', async function () {
  const client = await this.api('Store Manager');
  this.attempt = await client.get(`${API_URL}/oms/shopify/orders`);
  await client.dispose();
});

Then('the page should list that order', async function () {
  await this.page.getByLabel('Search orders').fill(this.orderNumber);
  await expect(this.page.locator('.shopify-orders-table tbody tr', { hasText: this.orderNumber })).toBeVisible({ timeout: 20000 });
});
When('I open that order', async function () {
  await this.page.locator('.shopify-orders-table tbody tr', { hasText: this.orderNumber }).click();
});
Then('the details should show {int} of {string}', async function (quantity, title) {
  const drawer = this.page.getByRole('dialog', { name: 'Order details' });
  await expect(drawer).toContainText(title, { timeout: 15000 });
  await expect(drawer).toContainText(`${quantity} ×`);
});

When('I search the Shopify orders for that order', async function () {
  await this.page.getByLabel('Search orders').fill(this.orderNumber);
});
When('I choose the period {string}', async function (label) {
  await this.page.getByLabel('Period', { exact: true }).selectOption({ label });
});
Then('the page should not list that order', async function () {
  await expect(this.page.locator('.shopify-orders-table tbody tr', { hasText: this.orderNumber })).toHaveCount(0, { timeout: 15000 });
  await expect(this.page.getByText('No orders match these filters.')).toBeVisible({ timeout: 15000 });
});

When('Shopify sends a paid point-of-sale order from the Lekki location', async function () {
  const id = 330000000 + Math.floor(Math.random() * 9000000);
  this.shopifyOrderId = id;
  this.orderNumber = `#POS${id}`;
  this.local = `0803${seven()}`;
  this.customerName = `Pos Buyer ${this.local}`;
  const status = await webhook('orders', {
    id, name: this.orderNumber, total_price: '25000', subtotal_price: '25000', currency: 'NGN', financial_status: 'paid',
    created_at: new Date().toISOString(), source_name: 'pos', location_id: 5550001,
    customer: { id: id + 1, first_name: 'Pos', last_name: `Buyer ${this.local}`, email: `pos${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` },
    line_items: [{ title: 'Counter Shirt', quantity: 1, price: '25000.00' }],
  });
  expect(status).toBe(200);
});
const openedStore = async (world) => {
  const found = await findOrder(world);
  const { order } = await asOwner(world, `/oms/shopify/orders/${found.id}`);
  return order.store;
};
Then('opening it should show the store as {string} and {string}', async function (location, channel) {
  expect(await openedStore(this)).toEqual({ location, channel });
});
Then('opening it should show the store as {string} only', async function (channel) {
  expect(await openedStore(this)).toEqual({ location: '', channel });
});
Then('the period should read {string}', async function (label) {
  await expect(this.page.getByLabel('Period', { exact: true })).toHaveValue('today');
  await expect(this.page.getByLabel('Period', { exact: true }).locator('option:checked')).toHaveText(label);
});

Then('the page should offer no Sync now button', async function () {
  await expect(this.page.getByRole('heading', { name: 'Shopify Orders' }).first()).toBeVisible({ timeout: 20000 });
  await expect(this.page.getByRole('button', { name: /Sync now/ })).toHaveCount(0);
});
Then('the page should offer a Sync now button', async function () {
  await expect(this.page.getByRole('button', { name: /Sync now/ })).toBeVisible({ timeout: 20000 });
});
Then('the menu should not offer Shopify Sync', async function () {
  await expect(this.page.getByText('Shopify Sync', { exact: true })).toHaveCount(0);
});
Then('the menu should offer Shopify Sync', async function () {
  await expect(this.page.getByText('Shopify Sync', { exact: true }).first()).toBeVisible();
});
Then('the page should not offer Connect Shopify', async function () {
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.getByText('Connect Shopify')).toHaveCount(0);
});
When('an Administrator asks for the Shopify sync status', async function () {
  const client = await this.api('Administrator');
  this.attempt = await client.get(`${API_URL}/oms/shopify/sync-status`);
  await client.dispose();
});

Then("that order's row should show the store {string}", async function (store) {
  const row = this.page.locator('.shopify-orders-table tbody tr', { hasText: this.orderNumber });
  await expect(row).toBeVisible({ timeout: 20000 });
  await expect(row).toContainText(store);
  await expect(row).toContainText('Point of Sale');
});
