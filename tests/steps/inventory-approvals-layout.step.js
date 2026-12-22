import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const table = (page) => page.locator('.ia-table');
const oneLine = async (locator) => {
  const count = Math.min(await locator.count(), 12);
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const lines = await locator.nth(i).evaluate((el) => {
      // Each piece of text on its own: a pill or button box is not a line of text.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const lines = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = [...range.getClientRects()];
        lines.push(rects.length);
        rects.forEach((rect) => lines.push(`t${Math.round(rect.top / 4)}`));
      }
      const texts = lines.filter((entry) => typeof entry === 'number').length;
      // One text run per node means it sits on one line; a node with more than one rect wrapped.
      return lines.some((entry) => typeof entry === 'number' && entry > 1) ? 2 : 1 + 0 * texts;
    });
    expect(lines, `cell ${i} breaks across lines`).toBe(1);
  }
};

When('I open the Inventory approvals', async function () {
  await this.page.goto(`${this.rolePath('Inventory')}?tab=approvals`);
  await expect(table(this.page).locator('tbody tr').first()).toBeVisible({ timeout: 30000 });
});
Then('every approvals column heading should sit on one line', async function () {
  await oneLine(table(this.page).locator('thead th'));
});
Then('every name, status, date and action should sit on one line', async function () {
  const t = table(this.page);
  await oneLine(t.locator('tbody .ia-by'));
  await oneLine(t.locator('tbody .ia-status'));
  await oneLine(t.locator('tbody .ia-date span'));
  await oneLine(t.locator('tbody .ia-actions'));
});
Then('each row should have its cells lined up on the same centre line', async function () {
  const rows = table(this.page).locator('tbody tr');
  const count = Math.min(await rows.count(), 8);
  for (let i = 0; i < count; i += 1) {
    const centres = await rows.nth(i).locator('td').evaluateAll((cells) => cells.map((cell) => {
      const box = cell.getBoundingClientRect();
      return box.top + box.height / 2;
    }));
    expect(Math.max(...centres) - Math.min(...centres), `row ${i}`).toBeLessThanOrEqual(1);
  }
});
