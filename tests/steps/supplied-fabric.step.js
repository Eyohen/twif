import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const dropdown = (world) => world.page.getByLabel('Add fabric for Fabric test suit');

Then('the fabric dropdown should offer Client Supplied and Private Supplied', async function () {
  await expect(dropdown(this)).toBeVisible({ timeout: 20000 });
  const options = await dropdown(this).locator('option').allTextContents();
  expect(options).toEqual(expect.arrayContaining(['Client Supplied', 'Private Supplied']));
});
When('I choose {string} from the fabric dropdown', async function (label) {
  await dropdown(this).selectOption({ label });
});
When('I release the fabric', async function () {
  await this.page.getByRole('button', { name: /Release fabric|Approve & release/ }).click();
});
Then('the garment should read as released with {string}', async function (shown) {
  await expect(this.page.getByText('Released', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(this.page.getByText(shown, { exact: false }).first()).toBeVisible();
});

const readOrder = async (world) => {
  const client = await world.api('Owner');
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.fabricInvoice);
};
Then('the order should keep {string} as the garment\'s fabric and have it released', async function (shown) {
  const item = (await readOrder(this)).orderSheet.items[0];
  expect(item.fabrics).toEqual([expect.objectContaining({ clientSupplied: true, name: shown, ...(shown === 'Private supplied' ? { privateSupplied: true } : {}) })]);
  expect(item.fabricAllocated).toBe(true);
  expect(item.fabricAllocations || []).toHaveLength(0);
});

When('the {word} releases the first garment as private supplied', async function (role) { await release(this, role); });
When('the {word} {word} releases the first garment as private supplied', async function (a, b) { await release(this, `${a} ${b}`); });
const release = async (world, role) => {
  const client = await world.api(role);
  world.attempt = await client.patch(`${API_URL}/oms/jobs/${world.fabricInvoice}/fabrics`, {
    data: { items: [{ index: 0, fabrics: [{ clientSupplied: true, privateSupplied: true }], release: true }] },
  });
  await client.dispose();
};
