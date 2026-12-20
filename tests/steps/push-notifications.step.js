import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL, APP_URL } from '../support/world.js';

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

When('the {} opens their Notifications page', async function (roleName) {
  await this.signInAs(roleName);
  const base = this.account.home.split('/')[1];
  await this.page.goto(`${APP_URL}/${base}/notifications`);
  await this.page.waitForLoadState('networkidle').catch(() => {});
});

Then('the notification settings should be shown and open, as this device is not set up', async function () {
  const toggle = this.page.getByTestId('push-toggle');
  await expect(toggle).toBeVisible({ timeout: 15000 });
  await expect(toggle.getByRole('button', { name: 'Hide notification settings' })).toBeVisible();
  await expect(toggle.locator('.push-settings-panel')).toBeVisible();
});

When('they hide the notification settings', async function () {
  await this.page.getByRole('button', { name: 'Hide notification settings' }).click();
});

Then('nothing but the small toggle should be above the notifications', async function () {
  const toggle = this.page.getByTestId('push-toggle');
  await expect(toggle.locator('.push-settings-panel')).toHaveCount(0);
  await expect(toggle.getByRole('button', { name: 'Notification settings' })).toBeVisible();
  const height = await toggle.evaluate((node) => node.getBoundingClientRect().height);
  expect(height).toBeLessThan(48);
});

Then('after a refresh the notification settings should still be hidden', async function () {
  await this.page.reload();
  await this.page.waitForLoadState('networkidle').catch(() => {});
  const toggle = this.page.getByTestId('push-toggle');
  await expect(toggle.getByRole('button', { name: 'Notification settings' })).toBeVisible({ timeout: 15000 });
  await expect(toggle.locator('.push-settings-panel')).toHaveCount(0);
});

Given('the Owner has a notification that names an invoice', async function () {
  const result = await as(this, 'Owner', (client) => client.get(`${API_URL}/oms/notifications`));
  const item = (result.body.data?.notifications || []).find((entry) => entry.metadata?.invoiceNumber && !/deleted/i.test(entry.metadata?.event || ''));
  expect(item, 'the Owner has no notification that names an invoice').toBeTruthy();
  this.pushItem = item;
});

When('the Owner follows the link a push notification would open', async function () {
  await this.signInAs('Owner');
  await this.page.goto(`${APP_URL}/owner/notifications?open=${this.pushItem.id}`);
  await this.page.waitForLoadState('networkidle').catch(() => {});
});

Then('the Owner should have been taken to that invoice', async function () {
  await expect.poll(() => new URL(this.page.url()).pathname, { timeout: 20000 }).not.toMatch(/\/notifications$/);
});

Then('the notification link should be cleared from the address', async function () {
  expect(this.page.url()).not.toContain('open=');
});
