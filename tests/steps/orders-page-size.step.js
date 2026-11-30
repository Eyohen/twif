import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

When('I open the Orders page with every order listed', async function () {
  await this.page.goto(this.rolePath('Orders'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator('nav button, .os-filter-pills button', { hasText: /^All\b/ }).first().click();
  await this.page.waitForTimeout(500);
});

const visibleRows = (page) => page.locator('table tbody tr:visible');

Then('the page should list as many orders as exist up to 50', async function () {
  const client = await this.api(this.role);
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  const expected = Math.min(50, invoices.length);
  expect(expected, 'this check needs more than 10 orders to mean anything').toBeGreaterThan(10);
  await expect(visibleRows(this.page)).toHaveCount(expected, { timeout: 20000 });
});

Then('the page should list as many order sheets as exist up to 50', async function () {
  const client = await this.api(this.role);
  const invoices = (await (await client.get(`${API_URL}/oms/invoices/sent`)).json())?.data?.invoices || [];
  await client.dispose();
  const sheets = invoices.filter((invoice) => invoice.orderSheet?.status).length;
  const expected = Math.min(50, sheets);
  expect(expected, 'this check needs more than 10 order sheets to mean anything').toBeGreaterThan(10);
  await expect(visibleRows(this.page)).toHaveCount(expected, { timeout: 20000 });
});
