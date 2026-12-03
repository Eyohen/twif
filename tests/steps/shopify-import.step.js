import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import http from 'node:http';
import crypto from 'node:crypto';
import { API_URL } from '../support/world.js';

const PORT = 9911;
const SHOP = 'test-shop.myshopify.com';
const SECRET = 'test-secret';

// A stand-in for the parts of Shopify's API the integration calls.
const stand = { server: null, subscriptions: [], stamp: Date.now().toString().slice(-6) };
const customers = (stamp) => [1, 2, 3, 4, 5].map((n) => ({ id: 880000 + n, first_name: `Shop${n}`, last_name: `Import${stamp}`, email: `shop${n}.${stamp}@twif.test`, phone: `+23480${stamp}${n}0` }));
const orders = (stamp) => {
  const [c1, , , c4] = customers(stamp);
  return [
    { id: 990001, name: '#T1001', total_price: '45000.00', currency: 'NGN', financial_status: 'paid', fulfillment_status: null, created_at: new Date().toISOString(), customer: c1 },
    { id: 990002, name: '#T1002', total_price: '12000.00', currency: 'NGN', financial_status: 'pending', fulfillment_status: null, created_at: new Date().toISOString(), customer: c4 },
    { id: 990003, name: '#T1003', total_price: '8000.00', currency: 'NGN', financial_status: 'paid', fulfillment_status: null, created_at: new Date().toISOString(), customer: null },
  ];
};

const startStandIn = () => new Promise((resolve) => {
  if (stand.server) return resolve();
  stand.server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const json = (status, value, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(value)); };
      if (req.method === 'POST' && url.pathname === '/admin/oauth/access_token') return json(200, { access_token: 'shpat_stand_in', scope: 'read_customers,read_orders' });
      if (req.method === 'POST' && url.pathname.endsWith('/webhooks.json')) {
        const { topic, address } = JSON.parse(body).webhook;
        if (stand.subscriptions.some((entry) => entry.topic === topic && entry.address === address)) return json(422, { errors: { address: ['for this topic has already been taken'] } });
        stand.subscriptions.push({ topic, address });
        return json(201, { webhook: { topic, address } });
      }
      if (req.headers['x-shopify-access-token'] !== 'shpat_stand_in') return json(401, { errors: 'Invalid API key or access token' });
      if (url.pathname.endsWith('/customers.json')) {
        const list = customers(stand.stamp);
        if (url.searchParams.get('page_info') === 'page2') return json(200, { customers: list.slice(3) });
        return json(200, { customers: list.slice(0, 3) }, { link: `<http://localhost:${PORT}/admin/api/2025-10/customers.json?page_info=page2&limit=250>; rel="next"` });
      }
      if (url.pathname.endsWith('/orders.json')) return json(200, { orders: orders(stand.stamp) });
      // As on the real shop: the locations list needs a permission the app does not hold,
      // while an order's activity timeline names the shop it was fulfilled from.
      if (url.pathname.endsWith('/locations.json')) return json(403, { error: '[API] This action requires merchant approval for read_locations scope.' });
      if (req.method === 'POST' && url.pathname.endsWith('/graphql.json')) {
        return json(200, { data: { order: { events: { nodes: [
          { message: 'Confirmation #AB12 was generated for this order.' },
          { message: 'Shopify marked 1 item as fulfilled from Lekki Store.' },
        ] } } } });
      }
      return json(404, { errors: 'Not Found' });
    });
  }).listen(PORT, () => {
    // Not left holding the test run open once the scenarios are done.
    stand.server.unref();
    resolve();
  });
});

const owner = (world) => world.api('Owner');
const readStatus = async (world) => {
  const client = await owner(world);
  const body = await (await client.get(`${API_URL}/oms/shopify/sync-status`)).json();
  await client.dispose();
  return body.data;
};

Given('a stand-in Shopify store is running and the API is set up to use it', async function () {
  await startStandIn();
  const status = await readStatus(this);
  if (status.setup.shopDomain !== SHOP) return 'skipped';
  return undefined;
});

const callback = async () => {
  const state = crypto.randomBytes(8).toString('hex');
  const query = { code: 'stand-in-code', shop: SHOP, state, timestamp: String(Math.floor(Date.now() / 1000)) };
  const message = Object.keys(query).sort().map((key) => `${key}=${query[key]}`).join('&');
  const hmac = crypto.createHmac('sha256', SECRET).update(message).digest('hex');
  const client = await request.newContext({ extraHTTPHeaders: { Cookie: `shopify_oauth_state=${state}` } });
  const response = await client.get(`${API_URL}/oms/shopify/callback`, { params: { ...query, hmac } });
  const text = await response.text();
  await client.dispose();
  return { status: response.status(), text };
};

When('Shopify returns the owner to the install callback', async function () {
  stand.subscriptions.length = 0;
  this.callbackResult = await callback();
});
Given('the shop is connected', async function () {
  if (!(await readStatus(this)).setup.connected) {
    const result = await callback();
    expect(result.status, result.text).toBe(200);
  }
});
Then('the shop should be connected', async function () {
  expect(this.callbackResult.status, this.callbackResult.text).toBe(200);
  expect(this.callbackResult.text).toContain('Shopify is connected');
  expect((await readStatus(this)).setup.connected).toBe(true);
});
Then('the stand-in store should have the four webhook subscriptions pointing at this server', async function () {
  const origin = new URL(API_URL).origin;
  const expected = [
    ['customers/create', '/api/oms/shopify/webhooks/customers'], ['customers/update', '/api/oms/shopify/webhooks/customers'],
    ['orders/create', '/api/oms/shopify/webhooks/orders'], ['orders/updated', '/api/oms/shopify/webhooks/orders'],
  ];
  for (const [topic, path] of expected) {
    expect(stand.subscriptions.some((entry) => entry.topic === topic && entry.address === `${origin}${path}`), `${topic} was not subscribed`).toBe(true);
  }
});

const startImport = async (world) => {
  const client = await owner(world);
  const response = await client.post(`${API_URL}/oms/shopify/import`);
  expect(response.status(), await response.text()).toBe(202);
  let progress;
  await expect.poll(async () => {
    progress = (await (await client.get(`${API_URL}/oms/shopify/import-status`)).json()).data;
    return progress.running;
  }, { timeout: 30000 }).toBe(false);
  await client.dispose();
  return progress;
};
When('the Owner imports from Shopify', async function () { this.progress = await startImport(this); });
When('the Owner imports from Shopify again', async function () { this.progress = await startImport(this); });

Then('the import should finish with 5 customers and 3 orders, the guest order included', async function () {
  expect(this.progress.error).toBeNull();
  expect(this.progress.failures).toBe(0);
  expect(this.progress.customers).toBe(5);
  expect(this.progress.orders).toBe(3);
  expect(this.progress.skippedOrders).toBe(0);
});

const ours = async (world) => {
  const client = await owner(world);
  const list = (await (await client.get(`${API_URL}/oms/customers`)).json()).data.customers;
  await client.dispose();
  // Matched by the stand-in's names, not by this run's stamp: a customer
  // imported on an earlier run keeps the name it was first given.
  return list.filter((entry) => /^Shop[1-5] Import/.test(String(entry.fullName)));
};
Then('all 5 customers should be on the Customers list with their orders against them', async function () {
  const found = await ours(this);
  expect(found).toHaveLength(5);
  const numbers = found.flatMap((entry) => (entry.shopifyOrders || []).map((order) => order.orderNumber)).sort();
  expect(numbers).toEqual(['#T1001', '#T1002']);
});
Then('each of the 5 customers should appear only once', async function () {
  const found = await ours(this);
  expect(found).toHaveLength(5);
  expect(found.flatMap((entry) => entry.shopifyOrders || [])).toHaveLength(2);
});

When('the Owner sets up live updates', async function () {
  const client = await owner(this);
  const response = await client.post(`${API_URL}/oms/shopify/register-webhooks`);
  this.webhookResults = (await response.json()).data.webhooks;
  await client.dispose();
});
Then('every subscription should read as already registered', async function () {
  expect(this.webhookResults).toHaveLength(4);
  for (const entry of this.webhookResults) expect(entry.result).toBe('already registered');
});

When('the {word} tries to start an import', async function (role) { await tryImport(this, role); });
When('the {word} {word} tries to start an import', async function (a, b) { await tryImport(this, `${a} ${b}`); });
const tryImport = async (world, role) => {
  const client = await world.api(role);
  world.attempt = await client.post(`${API_URL}/oms/shopify/import`);
  await client.dispose();
};

Then('the page should show the shop as connected', async function () {
  await expect(this.page.locator('.shopify-steps li.is-done', { hasText: 'Shopify connected' })).toBeVisible({ timeout: 20000 });
});
When('I press Import from Shopify', async function () {
  await this.page.getByRole('button', { name: /Import from Shopify/ }).click();
});
Then('the page should report the import finished', async function () {
  const section = this.page.locator('section[aria-label="Import progress"]');
  await expect(section).toContainText('Last import', { timeout: 30000 });
  await expect(section).toContainText('5');
  await expect(section).toContainText('customers');
});
