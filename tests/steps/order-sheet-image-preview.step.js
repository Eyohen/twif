import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

Given('an order sheet with a style reference image', async function () {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVIMG${stamp}`;
  const customer = `Image Customer ${stamp}`;
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const segun = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(segun?.tailorDepartments || []), segun?.tailorDepartment].filter(Boolean));
  const department = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key)) || departments.find((entry) => entry.status === 'active');
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));

  const manager = await this.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `img.${stamp}@twif.test`, phone: `0891${stamp}0` },
      items: [{ description: 'Image suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'fully_paid', paymentMethod: 'transfer',
      recipientEmail: `img.${stamp}@twif.test`, amountReceived: 50000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Image suit', customer, measurements: 'Chest 40',
        delivery: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
        items: [{ item: 'Image suit', pieces: 1, departments: [department.key], departmentFields: { [department.key]: required }, styleImages: [{ label: 'Collar reference', name: 'collar.png', type: 'image/png', dataUrl: PNG }] }],
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.dispose();
  await manager.dispose();
  this.imageInvoice = invoiceNumber;
});

When('I open that order sheet from the Order Sheets list', async function () {
  await this.page.goto(this.rolePath('Order Sheets'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator('tr:visible', { hasText: this.imageInvoice }).first().click();
  await expect(this.page.getByText('Order Sheet Details')).toBeVisible({ timeout: 15000 });
});

When('I click the attached image', async function () {
  this.pagesBefore = this.context.pages().length;
  await this.page.getByRole('button', { name: /View Collar reference full size/i }).click();
});

Then('the image should open full size on the same page', async function () {
  const viewer = this.page.getByRole('dialog', { name: /Collar reference/i });
  await expect(viewer).toBeVisible({ timeout: 10000 });
  await expect(viewer.locator('img')).toBeVisible();
  const loaded = await viewer.locator('img').evaluate((image) => image.complete && image.naturalWidth > 0);
  expect(loaded, 'the image did not load').toBe(true);
});

Then('no new browser tab should have opened', async function () {
  await this.page.waitForTimeout(500);
  expect(this.context.pages().length).toBe(this.pagesBefore);
});

When('I close the image viewer', async function () {
  await this.page.getByRole('button', { name: 'Close', exact: true }).click();
});

Then('the image viewer should be gone and the order sheet still on screen', async function () {
  await expect(this.page.getByRole('dialog', { name: /Collar reference/i })).toHaveCount(0);
  await expect(this.page.getByText('Order Sheet Details')).toBeVisible();
});
