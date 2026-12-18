import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

Given('an approved order with two style pictures, which the tailor has started', async function () {
  await raiseOrder(this, { withOtherDepartment: false, images: true });
});

Given('an approved order with two style pictures, not yet started', async function () {
  await raiseOrder(this, { withOtherDepartment: false, images: true, raisedBy: 'Store Manager' });
  const owner = await this.api('Owner');
  const reset = await owner.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Order Sheet Confirmed' } });
  expect(reset.ok(), JSON.stringify(await reset.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
});

const listed = async (world, role, query = '') => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}/oms/invoices/sent${query}`)).json();
  await client.dispose();
  return (body.data.invoices || []).find((entry) => entry.invoiceNumber === world.readyInvoice);
};

Then('the invoice list should carry no picture data for it', async function () {
  const invoice = await listed(this, 'Owner');
  const pictures = invoice.orderSheet.items[0].styleImages;
  expect(pictures).toHaveLength(2);
  expect(JSON.stringify(invoice)).not.toContain('data:image');
  expect(pictures.every((picture) => picture.hasImage)).toBe(true);
});

Then("the order's pictures should be available on their own", async function () {
  const client = await this.api('Owner');
  const body = await (await client.get(`${API_URL}/oms/invoices/sent/${this.readyInvoice}/style-images`)).json();
  await client.dispose();
  expect(body.data.items[0]).toHaveLength(2);
  expect(body.data.items[0].every((picture) => String(picture.dataUrl).startsWith('data:image'))).toBe(true);
});

When("the Production Manager saves the job back exactly as the list shows it", async function () {
  const invoice = await listed(this, 'Production Manager', '?production=true');
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { ...invoice.orderSheet, productionNote: 'Saved from the list' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

Then('the job window should show {int} reference pictures', async function (count) {
  await expect(this.page.locator('.tailor-style-image img')).toHaveCount(count, { timeout: 20000 });
});

When('the Store Manager edits that order sheet and saves it', async function () {
  await this.signInAs('Store Manager');
  await this.page.goto(`${this.rolePath('Order Sheet')}?edit=${this.readyInvoice}`);
  await expect(this.page.locator('.os-image-slot-filled')).toHaveCount(2, { timeout: 30000 });
  await this.page.getByLabel('Design Notes').first().fill('Edited by the Store Manager');
  await this.page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(this.page.getByText(/saved|updated/i).first()).toBeVisible({ timeout: 30000 });
});
