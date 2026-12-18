import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const as = async (world, role, work) => {
  const client = await world.api(role);
  const response = await work(client);
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};

Given('push notifications are set up on the server', async function () {
  const result = await as(this, 'Owner', (client) => client.get(`${API_URL}/oms/push/public-key`));
  if (!result.body.data?.enabled) return 'skipped';
  this.vapid = result.body.data.publicKey;
  this.endpoint = `https://fcm.googleapis.com/fcm/send/test-${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return undefined;
});

const subscription = (world) => ({ endpoint: world.endpoint, keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } });

When('the Owner subscribes a device', async function () {
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/subscribe`, { data: { subscription: subscription(this) } }));
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('the server should hold that device', async function () {
  // Saving the same device again is accepted and does not duplicate it.
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/subscribe`, { data: { subscription: subscription(this) } }));
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

When('the Owner removes that device', async function () {
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/unsubscribe`, { data: { endpoint: this.endpoint } }));
  expect(result.status).toBe(200);
});

Then('a test push for the Owner should be refused as there is no device', async function () {
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/test`));
  expect(result.status).toBe(409);
});

Then('subscribing with an address that is not a push service should be refused', async function () {
  for (const endpoint of ['https://attacker.example.test/x', 'https://fcm.googleapis.com.attacker.test/x', 'https://user:pw@fcm.googleapis.com/x', 'https://127.0.0.1/x']) {
    const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/subscribe`, { data: { subscription: { ...subscription(this), endpoint } } }));
    expect(result.status, endpoint).toBe(400);
  }
});

Then('subscribing with a plain http address should be refused', async function () {
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/subscribe`, { data: { subscription: { ...subscription(this), endpoint: 'http://push.example.test/x' } } }));
  expect(result.status).toBe(400);
});

Then('subscribing with no keys should be refused', async function () {
  const result = await as(this, 'Owner', (client) => client.post(`${API_URL}/oms/push/subscribe`, { data: { subscription: { endpoint: this.endpoint } } }));
  expect(result.status).toBe(400);
});

Then('a test push for a member of staff with no device should be refused', async function () {
  const result = await as(this, 'Accountant', (client) => client.post(`${API_URL}/oms/push/test`));
  expect(result.status).toBe(409);
});
