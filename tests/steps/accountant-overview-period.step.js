import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const bar = (world) => world.page.locator('.owner-period-filter');
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const rangeFor = (label) => {
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const y = now.getFullYear(); const m = now.getMonth(); const d = now.getDate();
  const day = (yy, mm, dd) => iso(new Date(yy, mm, dd, 12));
  if (label === 'Yesterday') return [day(y, m, d - 1), day(y, m, d - 1)];
  if (label === 'This Week') { const monday = d - ((now.getDay() + 6) % 7); return [day(y, m, monday), day(y, m, monday + 6)]; }
  if (label === 'Last Week') { const monday = d - ((now.getDay() + 6) % 7) - 7; return [day(y, m, monday), day(y, m, monday + 6)]; }
  if (label === 'Last Month') return [day(y, m - 1, 1), day(y, m, 0)];
  if (label === 'This Month') return [day(y, m, 1), day(y, m + 1, 0)];
  if (label === 'This Year') return [day(y, 0, 1), day(y, 11, 31)];
  if (label === 'January 2020') return ['2020-01-01', '2020-01-31'];
  return [day(y, m, d), day(y, m, d)];
};

When('I choose the Accountant Overview period {string}', async function (label) {
  await expect(bar(this)).toBeVisible({ timeout: 20000 });
  await bar(this).getByRole('button', { name: label, exact: true }).click();
});
When('I set the Overview dates to January 2020', async function () {
  await bar(this).getByLabel('From date').fill('2020-01-01');
  await bar(this).getByLabel('To date').fill('2020-01-31');
});

const kpiNumber = async (page, label) => {
  const card = page.locator('.accounts-kpi', { has: page.getByText(label, { exact: true }) }).first();
  await expect(card).not.toContainText('…', { timeout: 20000 });
  const strong = await card.locator('strong').first().innerText();
  return Number(strong.replace(/[^\d.]/g, ''));
};

Then(/^the Accountant Overview banners should match the Reports for (.+)$/, async function (label) {
  const [from, to] = rangeFor(label);
  const client = await this.api('Accountant');
  const report = (await (await client.get(`${API_URL}/oms/reports/end-of-period`, { params: { from, to } })).json()).data.report;
  await client.dispose();
  const rows = report.invoices;
  const sum = (list) => list.reduce((total, row) => total + Number(row.total || 0), 0);
  await expect.poll(() => kpiNumber(this.page, 'Total Invoiced'), { timeout: 20000 }).toBe(Math.round(report.summary.totalInvoiced));
  await expect.poll(() => kpiNumber(this.page, 'Total Revenue'), { timeout: 20000 }).toBe(Math.round(report.summary.totalRevenue));
  await expect.poll(() => kpiNumber(this.page, 'Awaiting Review'), { timeout: 20000 }).toBe(rows.filter((row) => row.approvalStatus === 'Pending Accounts').length);
  await expect.poll(() => kpiNumber(this.page, 'Partial Payments'), { timeout: 20000 }).toBe(rows.filter((row) => row.paymentStatus === 'Partial Paid').length);
  // The payment overview counts the same invoices.
  await expect(this.page.locator('.payment-donut')).toContainText(String(rows.length), { timeout: 20000 });
  void sum;
});
Then('the review queue should be empty for that period', async function () {
  await expect(this.page.getByText('No invoices are awaiting review.')).toBeVisible({ timeout: 20000 });
});
