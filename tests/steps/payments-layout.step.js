import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Given('the window is {int} pixels wide', async function (width) {
  await this.page.setViewportSize({ width, height: 900 });
});

const waitForRows = async (page) => {
  await expect(page.locator('.payments-table-desktop tbody tr').first()).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState('networkidle');
};

Then('every payment column heading should sit on one line', async function () {
  await waitForRows(this.page);
  const heights = await this.page.locator('.payments-table-desktop thead th').evaluateAll((cells) => cells.map((cell) => ({
    text: cell.textContent, height: Math.round(cell.getBoundingClientRect().height),
  })));
  // A heading broken across lines is roughly twice the height of one that is not.
  const tallest = Math.max(...heights.map((cell) => cell.height));
  const shortest = Math.min(...heights.map((cell) => cell.height));
  expect(tallest - shortest, `headings wrap: ${JSON.stringify(heights)}`).toBeLessThanOrEqual(2);
  expect(tallest, `a heading is more than one line tall: ${JSON.stringify(heights)}`).toBeLessThan(46);
});

Then('every amount in the payment records should sit on one line', async function () {
  const broken = await this.page.locator('.payments-table-desktop tbody tr').evaluateAll((rows) => rows.flatMap((row) => {
    // Amount, Received and Balance: the figures that used to split as "₦50," / "000".
    return [4, 5, 6].map((position) => row.children[position - 1]?.querySelector('strong')).filter(Boolean)
      .filter((figure) => figure.getClientRects().length > 1 || figure.getBoundingClientRect().height > 24)
      .map((figure) => figure.textContent);
  }));
  expect(broken, `figures broken over two lines: ${broken.join(', ')}`).toEqual([]);
});

Then('the View button on each payment should be fully inside the table', async function () {
  const outside = await this.page.locator('.payments-table-desktop').evaluate((wrapper) => {
    const edge = wrapper.getBoundingClientRect().right;
    return [...wrapper.querySelectorAll('tbody button')].filter((button) => button.getBoundingClientRect().right > edge + 0.5).length;
  });
  expect(outside, 'View buttons run past the edge of the table').toBe(0);
});
