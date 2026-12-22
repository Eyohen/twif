import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL, APP_URL } from '../support/world.js';

const baseOf = (world) => world.account.home.split('/')[1];

Given('a notification that names an invoice is waiting for the {}', async function (role) {
  const client = await this.api(role);
  const body = await (await client.get(`${API_URL}/oms/notifications`)).json();
  await client.dispose();
  const item = (body.data?.notifications || []).find((entry) => entry.metadata?.invoiceNumber && entry.metadata?.event !== 'invoice_deleted' && entry.message);
  expect(item, `the ${role} has no notification that names an invoice`).toBeTruthy();
  this.contextItem = item;
});

When('the {} opens that notification from their Notifications page', async function (role) {
  await this.signInAs(role);
  await this.page.goto(`${APP_URL}/${baseOf(this)}/notifications`);
  const row = this.page.locator('article.notification-actionable', { hasText: this.contextItem.message }).first();
  await expect(row).toBeVisible({ timeout: 30000 });
  await row.click();
});

When('the {} follows the link a push notification would open for it', async function (role) {
  await this.signInAs(role);
  await this.page.goto(`${APP_URL}/${baseOf(this)}/notifications?open=${this.contextItem.id}`);
});

Then("the page they land on should show that notification's message as a heading", async function () {
  await expect(this.page).not.toHaveURL(/\/notifications(\?|$)/, { timeout: 30000 });
  await expect(this.page.getByTestId('notification-context')).toHaveText(new RegExp(this.contextItem.message.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), { timeout: 20000 });
  await expect(this.page.getByTestId('notification-context')).toContainText(this.contextItem.message.trim().slice(0, 60));
});

Then('the heading should sit on one line', async function () {
  const lines = await this.page.getByTestId('notification-context').locator('span').evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  });
  expect(lines).toBe(1);
});

When('the page is refreshed', async function () { await this.page.reload(); });
When('they dismiss the heading', async function () { await this.page.getByRole('button', { name: 'Dismiss notification heading' }).click(); });
When('they go to their Overview from the menu', async function () {
  await this.page.goto(`${APP_URL}${this.account.home}`);
});
Then('there should be no notification heading', async function () {
  await expect(this.page.getByTestId('notification-context')).toHaveCount(0, { timeout: 15000 });
});
