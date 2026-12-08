import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
// A day is the day in Lagos (UTC+1), the same on every page that reports a period.
const utcDay = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
const monthStart = () => `${utcDay().slice(0, 8)}01`;

const summaryFor = async (world, from, to) => {
  const client = await world.api('Accountant');
  const body = await (await client.get(`${API_URL}/oms/reports/end-of-period`, { params: { from, to } })).json();
  await client.dispose();
  return body.data.report.summary;
};

Given('the report figures for today are noted', async function () {
  this.before = await summaryFor(this, utcDay(), utcDay());
});
Given('the report figures for this month are noted', async function () {
  this.before = await summaryFor(this, monthStart(), utcDay());
});

async function raise(world, total, paid, status = 'partial_paid') {
  const stamp = Date.now().toString().slice(-6);
  world.revenueInvoice = `INVREV${stamp}`;
  const manager = await world.api('Store Manager');
  const sent = await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: world.revenueInvoice,
      customer: { name: `Revenue Customer ${stamp}`, email: `rev.${stamp}@twif.test`, phone: `0861${stamp}0` },
      items: [{ description: 'Revenue suit', quantity: 1, rate: total, amount: total }],
      subtotal: total, balanceDue: total, paymentStatus: status, paymentMethod: 'transfer',
      recipientEmail: `rev.${stamp}@twif.test`, amountReceived: paid,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const body = await sent.json().catch(() => ({}));
  // The email cannot be sent locally; the invoice is saved before that fails.
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBeTruthy();
  world.revenueInvoice = body.data.invoiceNumber;
  await manager.dispose();
}

Given('an invoice of {int} is raised with {int} paid on it', async function (total, paid) { await raise(this, total, paid); });

When('Accounts record a further {int} on that invoice', async function (amount) {
  const accountant = await this.api('Accountant');
  const response = await accountant.patch(`${API_URL}/oms/invoices/${this.revenueInvoice}/payment`, {
    data: { amountReceived: amount, method: 'transfer', paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] },
  });
  const body = await response.json().catch(() => ({}));
  await accountant.dispose();
  expect(response.status(), JSON.stringify(body)).toBe(200);
});

Given('a fully paid invoice of {int} is raised', async function (total) { await raise(this, total, total, 'fully_paid'); });

When('Accounts approve that invoice', async function () {
  const accountant = await this.api('Accountant');
  const response = await accountant.patch(`${API_URL}/oms/invoices/${this.revenueInvoice}/account-approval`, { data: { status: 'Approved' } });
  const body = await response.json().catch(() => ({}));
  await accountant.dispose();
  expect(response.status(), JSON.stringify(body)).toBe(200);
});

Then('Total Invoice for today should have risen by {int}', async function (amount) {
  const after = await summaryFor(this, utcDay(), utcDay());
  expect(after.totalInvoiced - this.before.totalInvoiced).toBe(amount);
});
Then('Total Revenue for today should not have risen', async function () {
  const after = await summaryFor(this, utcDay(), utcDay());
  expect(after.totalRevenue - this.before.totalRevenue).toBe(0);
});
Then('Total Revenue for today should have risen by {int}', async function (amount) {
  const after = await summaryFor(this, utcDay(), utcDay());
  expect(after.totalRevenue - this.before.totalRevenue).toBe(amount);
});

const cardValue = async (page, label) => {
  const text = await page.locator('div', { has: page.getByText(label, { exact: true }) }).filter({ hasText: /₦/ }).last().innerText();
  return Number(String(text.match(/₦\s?([\d,]+(?:\.\d+)?)/)?.[1] || 'NaN').replaceAll(',', ''));
};

// The Owner and Admin open on Today; the Accountant picks dates and has no buttons.
When('I show this month on the Reports page', async function () {
  const button = this.page.locator('.owner-period-filter').getByRole('button', { name: 'This Month', exact: true });
  if (await button.count()) await button.click();
  await expect(this.page.locator('.os-page[aria-busy="true"]')).toHaveCount(0, { timeout: 20000 });
});

Then('there should be a Total Invoice figure and a Total Revenue figure', async function () {
  await expect(this.page.getByText('Total Invoice', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(this.page.getByText('Total Revenue', { exact: true })).toBeVisible();
});
Then('Total Invoice should show the value invoiced this month', async function () {
  const summary = await summaryFor(this, monthStart(), utcDay());
  expect(await cardValue(this.page, 'Total Invoice')).toBe(Math.round(summary.totalInvoiced));
});
Then('Total Revenue should show the payments received this month', async function () {
  const summary = await summaryFor(this, monthStart(), utcDay());
  expect(await cardValue(this.page, 'Total Revenue')).toBe(Math.round(summary.totalRevenue));
});

Then('the Overview headers should include Total Revenue', async function () {
  await expect(this.page.locator('.accounts-kpi', { hasText: 'Total Revenue' })).toBeVisible({ timeout: 20000 });
  for (const label of ['Awaiting Review', 'Approved', 'Rejected / Flagged', 'Partial Payments', 'Total Invoiced', 'Inventory Alerts']) {
    await expect(this.page.locator('.accounts-kpi', { hasText: label }).first()).toBeAttached();
  }
});
Then('the Overview headers should scroll sideways', async function () {
  const overflow = await this.page.locator('.accounts-kpis').evaluate((node) => ({ wide: node.scrollWidth, shown: node.clientWidth, style: getComputedStyle(node).overflowX }));
  expect(overflow.wide).toBeGreaterThan(overflow.shown);
  expect(['auto', 'scroll']).toContain(overflow.style);
});

// The Overview and the Reports must give the same figures for the same period.
Then('the {word} Overview figures should match the Reports from the start of the year to today', async function (role) {
  const name = role === 'Administrator' ? 'Administrator' : role;
  const from = `${utcDay().slice(0, 4)}-01-01`;
  const client = await this.api(name);
  const figures = (await (await client.get(`${API_URL}/oms/stats/period-figures`, { params: { from, to: utcDay() } })).json()).data.current;
  const report = (await (await client.get(`${API_URL}/oms/reports/end-of-period`, { params: { from, to: utcDay() } })).json()).data.report.summary;
  await client.dispose();
  expect(figures.totalInvoiced).toBe(report.totalInvoiced);
  expect(figures.totalRevenue).toBe(report.totalRevenue);
  expect(figures.invoiceCount).toBe(report.invoiceCount);
});

When('I choose {string} on the Overview', async function (label) {
  await this.page.locator('.owner-period-filter').getByRole('button', { name: label, exact: true }).click();
});
const overviewCard = async (page, label) => {
  const card = page.locator('.owner-kpis > *', { has: page.getByText(label, { exact: true }) }).first();
  await expect(card).not.toContainText('…', { timeout: 20000 });
  const text = await card.innerText();
  return Number(String(text.match(/₦\s?([\d,]+(?:\.\d+)?)/)?.[1] || 'NaN').replaceAll(',', ''));
};
Then("the Overview's Total Invoice and Total Revenue should match the Reports for this month", async function () {
  const summary = await summaryFor(this, monthStart(), utcDay());
  expect(await overviewCard(this.page, 'Total Invoice')).toBe(Math.round(summary.totalInvoiced));
  expect(await overviewCard(this.page, 'Total Revenue')).toBe(Math.round(summary.totalRevenue));
});
