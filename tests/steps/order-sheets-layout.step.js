import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const table = (page) => page.locator('.os-sheets-table');
const ready = async (page) => {
  await expect(page.locator('.os-sheets-table tbody tr').first()).toBeVisible({ timeout: 30000 });
};
const oneLine = async (locator) => {
  const count = Math.min(await locator.count(), 12);
  for (let i = 0; i < count; i += 1) {
    const lines = await locator.nth(i).evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    });
    expect(lines, `cell ${i} breaks across lines`).toBe(1);
  }
};

Then('every Order Sheets column heading should sit on one line', async function () {
  await ready(this.page);
  await oneLine(table(this.page).locator('thead th'));
});
Then('every invoice number and created date should sit on one line', async function () {
  await oneLine(table(this.page).locator('tbody td:nth-child(1) > div:first-child'));
  await oneLine(table(this.page).locator('tbody td:nth-child(8)'));
});
Then('the Order Sheets columns should keep a readable width', async function () {
  for (const [column, floor] of [[2, 120], [3, 140], [4, 80], [5, 110]]) {
    const width = await table(this.page).locator(`tbody tr:first-child td:nth-child(${column})`).evaluate((el) => el.getBoundingClientRect().width);
    expect(width, `column ${column}`).toBeGreaterThanOrEqual(floor);
  }
});
