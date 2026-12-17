import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Then('the Week filter should be the chosen one', async function () {
  await expect(this.page.locator('.tailor-period nav button.is-on')).toHaveText('Week', { timeout: 20000 });
});

When("I open Segun's log", async function () {
  await this.page.getByLabel('Search tailors by name').fill('Segun');
  await this.page.locator('.tailor-log-table tbody tr', { hasText: 'Segun' }).first().locator('.tailor-open').click();
  await expect(this.page.locator('.tailor-log-table')).toBeVisible({ timeout: 20000 });
});

const listed = async (page) => {
  const rows = page.locator('.tailor-log-table tbody tr');
  await expect(rows.first()).toBeVisible({ timeout: 20000 });
  const cells = await rows.evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.innerText.trim())));
  return cells.filter((row) => row.length > 1);
};
// The figures count garment pieces. A row is an order; its Garment cell says how
// many of each garment's pieces are this tailor's where there is more than one.
const piecesIn = (rows) => rows.flatMap((row) => row[2].split(', '))
  .reduce((sum, part) => sum + Number(part.match(/\((\d+) of \d+ pieces/)?.[1] || 1), 0);
const figure = async (page, label) => {
  const box = page.locator('.tailor-figure', { hasText: label }).first();
  return Number((await box.locator('strong').innerText()).trim());
};

Then('the Finished figure should equal the number of Ready orders listed', async function () {
  const rows = await listed(this.page);
  expect(await figure(this.page, 'Finished')).toBe(piecesIn(rows.filter((row) => /^(Ready|Completed)/.test(row[3]))));
});
Then('the Still in hand figure should equal the number of other orders listed', async function () {
  const rows = await listed(this.page);
  expect(await figure(this.page, 'Still in hand')).toBe(piecesIn(rows.filter((row) => !/^(Ready|Completed)/.test(row[3]))));
});
Then('at least one order should be listed in progress', async function () {
  const rows = await listed(this.page);
  expect(rows.some((row) => row[3] === 'In Progress')).toBe(true);
});
Then('every Ready order should read On Time or Delayed and no other order should', async function () {
  const rows = await listed(this.page);
  for (const row of rows) {
    const due = row[4];
    if (/^Ready/.test(row[3]) && due !== 'Not set') expect(due, JSON.stringify(row)).toMatch(/On Time|Delayed/);
    if (!/^Ready/.test(row[3])) expect(due, JSON.stringify(row)).not.toMatch(/On Time|Delayed/);
  }
});
