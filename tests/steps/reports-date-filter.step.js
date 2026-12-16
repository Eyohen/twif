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

Then('the report period options should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom in that order', async function () {
  await expect(bar(this)).toBeVisible({ timeout: 20000 });
  expect(await bar(this).getByRole('button').allInnerTexts()).toEqual(['Last Month', 'Last Week', 'Yesterday', 'Today', 'This Week', 'This Month', 'This Year', 'Custom']);
});
Then('Today should be the chosen report period', async function () {
  await expect(bar(this).getByRole('button', { name: 'Today', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
When('I choose the report period {string}', async function (label) {
  await expect(bar(this)).toBeVisible({ timeout: 20000 });
  await bar(this).getByRole('button', { name: label, exact: true }).click();
});

const figureOf = async (page, label) => {
  const card = page.locator('div', { has: page.getByText(label, { exact: true }) }).filter({ hasText: /₦/ }).last();
  const text = await card.innerText();
  return Number(String(text.match(/₦\s?([\d,]+(?:\.\d+)?)/)?.[1] || 'NaN').replaceAll(',', ''));
};

Then(/^every figure on the Reports page should match the server for (.+)$/, async function (label) {
  const [from, to] = rangeFor(label);
  const roleName = this.role;
  const client = await this.api(roleName);
  const summary = (await (await client.get(`${API_URL}/oms/reports/end-of-period`, { params: { from, to } })).json()).data.report.summary;
  await client.dispose();
  await expect(this.page.locator('.os-page[aria-busy="true"]')).toHaveCount(0, { timeout: 20000 });
  await expect.poll(() => figureOf(this.page, 'Total Invoice'), { timeout: 20000 }).toBe(Math.round(summary.totalInvoiced));
  await expect.poll(() => figureOf(this.page, 'Total Revenue'), { timeout: 20000 }).toBe(Math.round(summary.totalRevenue));
  // The counts beside the money must follow the same dates.
  await expect(this.page.getByText(`${summary.invoiceCount} invoices`, { exact: true }).first()).toBeVisible({ timeout: 20000 });
});
