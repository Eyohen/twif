import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const ROLES = '(Store Manager|Accountant|Production Manager|Inventory Manager|Tailor)';

Then(new RegExp(`^the ${ROLES} should be refused when changing the Elite membership$`), async function (role) {
  const owner = await this.api('Owner');
  const elite = (await (await owner.get(`${API_URL}/oms/membership-tiers`)).json()).data.tiers.find((tier) => /elite/i.test(tier.name));
  await owner.dispose();
  const client = await this.api(role);
  const response = await client.patch(`${API_URL}/oms/membership-tiers/${elite.id}`, { data: { discountPercent: elite.discountPercent } });
  expect(response.status(), `${role} was allowed to change the Elite membership`).toBe(403);
  await client.dispose();
});

Then(new RegExp(`^the ${ROLES} should be refused when adding a membership$`), async function (role) {
  const client = await this.api(role);
  const response = await client.post(`${API_URL}/oms/membership-tiers`, { data: { name: `Probe ${Date.now()}` } });
  expect(response.status(), `${role} was allowed to add a membership`).toBe(403);
  await client.dispose();
});

Then(new RegExp(`^the ${ROLES} should be refused when removing a membership$`), async function (role) {
  const client = await this.api(role);
  const response = await client.delete(`${API_URL}/oms/membership-tiers/not-a-real-membership`);
  expect(response.status(), `${role} was allowed to remove a membership`).toBe(403);
  await client.dispose();
});

Then(/^the (Store Manager|Tailor) should be able to read the memberships$/, async function (role) {
  const client = await this.api(role);
  const response = await client.get(`${API_URL}/oms/membership-tiers`);
  expect(response.status()).toBe(200);
  await client.dispose();
});
