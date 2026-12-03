import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import crypto from 'node:crypto';
import { API_URL } from '../support/world.js';

const SECRET = 'test-secret';
const seven = () => String(Math.floor(Math.random() * 9000000) + 1000000);

const owner = (world) => world.api('Owner');
const allCustomers = async (world) => {
  const client = await owner(world);
  const list = (await (await client.get(`${API_URL}/oms/customers`)).json()).data.customers;
  await client.dispose();
  return list;
};
const withNumber = (list, local) => list.filter((entry) => String(entry.phone || '').replace(/\D/g, '').slice(-10) === local.slice(-10));

// A signed webhook, as Shopify would send it.
export const webhook = async (path, body) => {
  const raw = JSON.stringify(body);
  const hmac = crypto.createHmac('sha256', SECRET).update(raw).digest('base64');
  const client = await request.newContext();
  const response = await client.post(`${API_URL}/oms/shopify/webhooks/${path}`, {
    data: raw,
    headers: { 'content-type': 'application/json', 'x-shopify-hmac-sha256': hmac, 'x-shopify-webhook-id': crypto.randomUUID() },
  });
  const status = response.status();
  await client.dispose();
  return status;
};

Given('a customer was added by hand with the number 0803 followed by a fresh 7 digits', async function () {
  this.local = `0803${seven()}`;
  this.name = `Phone Match ${this.local}`;
  const client = await owner(this);
  const response = await client.post(`${API_URL}/oms/customers`, { data: { fullName: this.name, phone: this.local, email: `pm${this.local}@twif.test` } });
  expect(response.status(), await response.text()).toBe(201);
  await client.dispose();
});

When('another customer is added with the same number in international form', async function () {
  const client = await owner(this);
  this.attempt = await client.post(`${API_URL}/oms/customers`, { data: { fullName: 'Someone Else', phone: `+234${this.local.slice(1)}`, email: `other${this.local}@twif.test` } });
  this.attemptBody = await this.attempt.json();
  await client.dispose();
});
Then('it should be refused because the number is already used', async function () {
  expect(this.attempt.status()).toBe(409);
  expect(this.attemptBody.message).toContain(this.name);
});

When('Shopify sends a new customer with the same number in international form and a different email', async function () {
  this.shopifyId = 770000000 + Math.floor(Math.random() * 9000000);
  const status = await webhook('customers', { id: this.shopifyId, first_name: 'Shopify', last_name: 'Version', email: `shopify${this.local}@twif.test`, phone: `+234${this.local.slice(1)}` });
  expect(status).toBe(200);
});
Then('there should still be exactly one customer with that number', async function () {
  expect(withNumber(await allCustomers(this), this.local)).toHaveLength(1);
});
Then('that customer should keep their name', async function () {
  const [found] = withNumber(await allCustomers(this), this.local);
  expect(found.fullName).toBe(this.name);
});
When('Shopify later updates that customer with a new email and no phone number', async function () {
  const status = await webhook('customers', { id: this.shopifyId, first_name: 'Later', last_name: this.local, email: `later${this.local}@twif.test`, phone: null });
  expect(status).toBe(200);
});
Then('no extra customer should have been created for them', async function () {
  const list = await allCustomers(this);
  expect(list.filter((entry) => String(entry.fullName).includes(this.local) && entry.fullName !== this.name)).toHaveLength(0);
  expect(withNumber(list, this.local)).toHaveLength(1);
});

When('Shopify sends a guest order with that number', async function () {
  this.orderId = 660000000 + Math.floor(Math.random() * 9000000);
  this.orderNumber = `#PM${this.orderId}`;
  const status = await webhook('orders', {
    id: this.orderId, name: this.orderNumber, total_price: '15000.00', currency: 'NGN', financial_status: 'paid', created_at: new Date().toISOString(),
    customer: null, email: 'guest@twif.test', shipping_address: { first_name: 'Guest', last_name: 'Buyer', phone: `+234${this.local.slice(1)}` },
  });
  expect(status).toBe(200);
});
Then('the order should be listed against that customer', async function () {
  const [found] = withNumber(await allCustomers(this), this.local);
  expect((found.shopifyOrders || []).map((order) => order.orderNumber)).toContain(this.orderNumber);
});

When('Shopify sends a guest order with no phone number', async function () {
  this.orderId = 550000000 + Math.floor(Math.random() * 9000000);
  this.status = await webhook('orders', { id: this.orderId, name: `#NP${this.orderId}`, total_price: '5000.00', currency: 'NGN', financial_status: 'paid', created_at: new Date().toISOString(), customer: null, email: 'nophone@twif.test' });
});
Then('the order should be kept with no customer and counted in the figures', async function () {
  expect(this.status).toBe(200);
  const client = await owner(this);
  const listed = (await (await client.get(`${API_URL}/oms/shopify/orders`, { params: { search: `NP${this.orderId}` } })).json()).data;
  const mine = listed.orders.find((order) => order.orderNumber === `#NP${this.orderId}`);
  expect(mine, 'the guest order was dropped').toBeTruthy();
  expect(mine.customer.id).toBeNull();
  expect(mine.total).toBe(5000);
  const day = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  const { metrics } = (await (await client.get(`${API_URL}/oms/shopify/metrics`, { params: { from: day, to: day } })).json()).data;
  await client.dispose();
  expect(metrics.orderCount).toBeGreaterThanOrEqual(1);
  expect(metrics.revenue).toBeGreaterThanOrEqual(5000);
});
