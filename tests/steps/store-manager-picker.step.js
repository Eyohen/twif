import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

When('I start creating a store', async function () {
  await this.page.getByRole('button', { name: /new store|add store/i }).first().click();
  await expect(this.page.getByText('New Store', { exact: true })).toBeVisible();
});

Then('the store manager should be a list holding the active Store Managers, with no free-text box', async function () {
  const picker = this.page.getByLabel('Store Manager', { exact: true });
  await expect(picker).toBeVisible();
  expect(await picker.evaluate((element) => element.tagName)).toBe('SELECT');
  await expect(picker.locator('option', { hasText: 'Bola' })).toHaveCount(1);
  await expect(picker.locator('option', { hasText: 'No manager assigned' })).toHaveCount(1);
  await expect(this.page.getByPlaceholder('Assigned store manager')).toHaveCount(0);
});

const createStore = async (world, manager) => {
  const tag = Date.now().toString().slice(-6);
  const client = await world.api('Owner');
  const response = await client.post(`${API_URL}/oms/stores`, { data: { name: `Picker Store ${tag}`, location: 'Test Road', manager } });
  world.storeResponse = { status: response.status(), body: await response.json().catch(() => ({})) };
  if (world.storeResponse.status === 201) await client.delete(`${API_URL}/oms/stores/${world.storeResponse.body.data.store.id}`);
  await client.dispose();
};

When(/^the Owner creates a store naming the manager "([^"]+)"$/, async function (manager) { await createStore(this, manager); });

Then('the store should be refused as not an active Store Manager', function () {
  expect(this.storeResponse.status).toBe(400);
  expect(this.storeResponse.body.message).toMatch(/not an active Store Manager/);
});

Then('the store should be created with Bola as its manager', function () {
  expect(this.storeResponse.status, JSON.stringify(this.storeResponse.body)).toBe(201);
  expect(this.storeResponse.body.data.store.manager).toBe('Bola');
});
