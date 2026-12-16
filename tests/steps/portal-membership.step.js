import { Given, When, Then, After } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { APP_URL, API_URL } from '../support/world.js';

const portalToken = (world) => world.oldToken;

const profileOf = async (world) => {
  const client = await world.api('Owner');
  const body = await (await client.get(`${API_URL}/oms/track/${portalToken(world)}/profile`)).json();
  await client.dispose();
  return body.data.profile;
};

When('the customer opens their portal', async function () {
  await this.page.goto(`${APP_URL}/c/${portalToken(this)}/profile`);
  await this.page.waitForSelector('.client-portal-workspace', { timeout: 20000 });
});

Then('the portal should show the tracker with Spend, Purchases and Relationship', async function () {
  const tracker = this.page.getByTestId('membership-tracker');
  await expect(tracker).toBeVisible({ timeout: 15000 });
  for (const label of ['Spend', 'Purchases', 'Relationship']) await expect(tracker.locator('label', { hasText: label })).toHaveCount(1);
});

Then('the tracker should say what is still needed', async function () {
  const text = await this.page.getByTestId('membership-tracker').innerText();
  expect(text).toMatch(/you need all three/i);
  expect(text).toMatch(/more spend/);
  expect(text).toMatch(/more purchases/);
});

Then('the portal should not carry what each order cost', async function () {
  const profile = await profileOf(this);
  for (const invoice of profile.invoices) {
    expect(invoice.total, 'an order amount reached a customer who is not Elite').toBeUndefined();
    expect(invoice.balanceDue).toBeUndefined();
  }
});

Then('the membership figures should count only the orders Accounts have confirmed', async function () {
  // The order is raised and not yet approved, so nothing counts toward Elite.
  const profile = await profileOf(this);
  expect(profile.membership.progress.orders).toBe(0);
  expect(profile.membership.progress.spend).toBe(0);
  expect(profile.membership.goals).toEqual({ spend: 3000000, orders: 12, months: 12 });
  expect(profile.membership.tier).toBeTruthy();
  expect(profile.membership.qualifies).toBe(false);
});

Given('the Owner upgrades the customer to Elite', async function () {
  const owner = await this.api('Owner');
  const response = await owner.patch(`${API_URL}/oms/customers/${this.linkCustomerId}`, { data: { fullName: this.linkCustomer, phone: this.linkPhone, category: 'Elite Member' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});

Then('the portal should say they are an Elite Member', async function () {
  const panel = this.page.getByTestId('membership-elite');
  await expect(panel).toBeVisible({ timeout: 15000 });
  await expect(panel).toContainText('You are an Elite Member');
});

Then('the portal should not show the tracker', async function () {
  await expect(this.page.getByTestId('membership-tracker')).toHaveCount(0);
});

Then('the portal should link to the Elite benefits', async function () {
  const link = this.page.getByRole('link', { name: /See Elite benefits on our website/ });
  await expect(link).toBeVisible();
  expect(await link.getAttribute('href')).toMatch(/^https:\/\//);
});

Given('the order is confirmed by Accounts', async function () {
  // Paid enough that Accounts can approve it.
  const manager = await this.api('Store Manager');
  const paid = await manager.patch(`${API_URL}/oms/invoices/${this.linkInvoice}/payment`, {
    data: { amountReceived: 40000, method: 'transfer', paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }] },
  });
  expect(paid.ok(), JSON.stringify(await paid.json().catch(() => ({})))).toBe(true);
  await manager.dispose();
  const accountant = await this.api('Accountant');
  const approved = await accountant.patch(`${API_URL}/oms/invoices/${this.linkInvoice}/account-approval`, { data: { status: 'Approved' } });
  expect(approved.status(), JSON.stringify(await approved.json().catch(() => ({})))).toBe(200);
  await accountant.dispose();
});

Given('the Elite requirements are set low enough for that customer to meet them', async function () {
  const owner = await this.api('Owner');
  const tiers = (await (await owner.get(`${API_URL}/oms/membership-tiers`)).json()).data.tiers;
  const elite = tiers.find((tier) => /elite/i.test(tier.name));
  this.eliteBackup = { id: elite.id, minSpend: elite.minSpend, minOrders: elite.minOrders, minMonths: elite.minMonths };
  const response = await owner.patch(`${API_URL}/oms/membership-tiers/${elite.id}`, { data: { minSpend: 1000, minOrders: 1, minMonths: 0 } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});

Then('the portal should say their Elite status is being confirmed', async function () {
  const panel = this.page.getByTestId('membership-qualified');
  await expect(panel).toBeVisible({ timeout: 15000 });
  await expect(panel).toContainText('being confirmed');
});

// The requirements are the business's own settings, so they are always put back.
After(async function () {
  if (!this.eliteBackup) return;
  const owner = await this.api('Owner');
  await owner.patch(`${API_URL}/oms/membership-tiers/${this.eliteBackup.id}`, { data: this.eliteBackup });
  await owner.dispose();
  this.eliteBackup = null;
});
