import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const rangeFor = (label) => {
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const y = now.getFullYear(); const m = now.getMonth(); const d = now.getDate();
  const day = (yy, mm, dd) => iso(new Date(yy, mm, dd, 12));
  if (label === 'January 2020') return ['2020-01-01', '2020-01-31'];
  if (label === 'Yesterday') return [day(y, m, d - 1), day(y, m, d - 1)];
  if (label === 'This Week') { const monday = d - ((now.getDay() + 6) % 7); return [day(y, m, monday), day(y, m, monday + 6)]; }
  if (label === 'Last Week') { const monday = d - ((now.getDay() + 6) % 7) - 7; return [day(y, m, monday), day(y, m, monday + 6)]; }
  if (label === 'Last Month') return [day(y, m - 1, 1), day(y, m, 0)];
  if (label === 'This Month') return [day(y, m, 1), day(y, m + 1, 0)];
  if (label === 'This Year') return [day(y, 0, 1), day(y, 11, 31)];
  return [day(y, m, d), day(y, m, d)];
};

Then('the lead-time section should have no filter of its own', async function () {
  const panel = this.page.locator('.lead-time-panel[aria-label="Store Manager Lead-Time Performance"]');
  await expect(panel).toBeVisible({ timeout: 20000 });
  await expect(panel.locator('input[type="date"], select, [role="group"]')).toHaveCount(0);
});

Then(/^the lead-time stores should match the server for (.+)$/, async function (label) {
  const [from, to] = rangeFor(label);
  const client = await this.api('Owner');
  const { data } = await (await client.get(`${API_URL}/oms/stats/lead-time`, { params: { from, to } })).json();
  await client.dispose();
  await expect(this.page.locator('.lead-time-table')).toBeVisible({ timeout: 20000 });
  for (const store of data.stores) {
    const row = this.page.locator('.lead-time-table tbody tr', { hasText: store.name }).first();
    await expect.poll(async () => (await row.locator('td').allInnerTexts()).slice(1), { timeout: 20000 })
      .toEqual([String(store.ready), String(store.onTime), String(store.delayed), store.onTimePercent === null ? '—' : `${store.onTimePercent}%`, store.delayedPercent === null ? '—' : `${store.delayedPercent}%`]);
  }
});

const words = (from, to) => {
  const label = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return from === to ? `on ${label(from)}` : `from ${label(from)} to ${label(to)}`;
};
Then(/^the lead-time heading should name the (.+) dates$/, async function (label) {
  const [from, to] = rangeFor(label);
  await expect(this.page.locator('.lead-time-panel[aria-label="Store Manager Lead-Time Performance"] [data-testid="lead-time-period"]'))
    .toHaveText(`Orders marked Ready ${words(from, to)}, against the delivery date the Store Manager chose.`, { timeout: 20000 });
});
const totals = async (world) => {
  const row = world.page.locator('.lead-time-table tfoot tr td');
  await expect(row.first()).toBeVisible({ timeout: 20000 });
  const cells = await row.allInnerTexts();
  return { ready: Number(cells[1]), delayed: Number(cells[3]) };
};
Then('the lead-time section should count at least one delayed order', async function () {
  await expect.poll(async () => (await totals(this)).delayed, { timeout: 20000 }).toBeGreaterThan(0);
});
Then('the lead-time section should count no orders at all', async function () {
  await expect.poll(async () => (await totals(this)).ready, { timeout: 20000 }).toBe(0);
  const cells = await this.page.locator('.lead-time-table tfoot tr td').allInnerTexts();
  expect(cells.slice(4)).toEqual(['—', '—']);
});
