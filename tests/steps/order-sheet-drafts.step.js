import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const COUNT = 12;
const cards = (world) => world.page.locator('.os-item-card');

Given('a twelve item invoice ready for an order sheet', async function () {
  const stamp = Date.now().toString().slice(-7);
  const client = await this.api('Store Manager');
  const customer = `Long Sheet ${stamp}`;
  const phone = `0819${stamp}`;
  const made = await client.post(`${API_URL}/oms/customers`, { data: { fullName: customer, phone, email: '', measurements: { chest: '40', waist: '34' } } });
  expect(made.ok(), await made.text()).toBe(true);
  this.draftInvoice = `INVLONG${stamp}`;
  const sent = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: this.draftInvoice, skipEmail: true,
      customer: { name: customer, email: '', phone },
      items: Array.from({ length: COUNT }, (_, index) => ({ description: `Garment ${index + 1}`, quantity: 1, rate: 1000, amount: 1000 })),
      subtotal: 1000 * COUNT, balanceDue: 1000 * COUNT, paymentStatus: 'unpaid', recipientEmail: '',
    },
  });
  expect(sent.ok(), await sent.text()).toBe(true);
  await client.dispose();
});

When('I fill in all twelve garments', async function () {
  await this.page.goto(`${this.rolePath('Order Sheet')}?invoice=${this.draftInvoice}`);
  await expect(cards(this)).toHaveCount(COUNT, { timeout: 30000 });
  for (let index = 0; index < COUNT; index += 1) {
    const card = cards(this).nth(index);
    await card.locator('.department-picker select').selectOption({ index: 1 });
    for (const input of await card.locator('.os-department-fields input[required]').all()) await input.fill('Test');
    await card.getByLabel('Design Notes').fill(`Notes for garment ${index + 1}`);
  }
});

When('a moment passes', async function () {
  await this.page.waitForTimeout(1200);
});

When('I continue the unsaved order sheet', async function () {
  await this.page.goto(this.rolePath('Order Sheet'));
  await this.page.getByTestId('sheet-draft').filter({ hasText: this.draftInvoice }).getByRole('button', { name: 'Continue' }).click();
});

Then('all twelve garments should still be filled in', async function () {
  await expect(cards(this)).toHaveCount(COUNT, { timeout: 20000 });
  await expect(cards(this).nth(0).getByLabel('Design Notes')).toHaveValue('Notes for garment 1');
  await expect(cards(this).nth(COUNT - 1).getByLabel('Design Notes')).toHaveValue(`Notes for garment ${COUNT}`);
  await expect(cards(this).nth(COUNT - 1).locator('.department-chosen li')).toHaveCount(1);
});

When('my session ends', async function () {
  await this.page.evaluate(() => window.localStorage.setItem('twif_access_token', 'expired.token.value'));
});

When('I release the order sheet', async function () {
  await this.page.getByRole('button', { name: 'Release Order Sheet to Production' }).click();
});

Then('I should be told my session ended and my work is kept', async function () {
  await expect(this.page.getByText('Your session has ended').first()).toBeVisible({ timeout: 20000 });
});

When('I sign in again as the Store Manager', async function () {
  await this.signIn('Store Manager');
});

When('I add two phone photos to every garment', { timeout: 240000 }, async function () {
  // A noisy 3000 x 2000 picture, about what a phone camera produces.
  const dataUrl = await this.page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000; canvas.height = 2000;
    const context = canvas.getContext('2d');
    for (let x = 0; x < 3000; x += 6) for (let y = 0; y < 2000; y += 6) { context.fillStyle = `hsl(${(x + y) % 360},60%,${30 + Math.random() * 40}%)`; context.fillRect(x, y, 6, 6); }
    return canvas.toDataURL('image/jpeg', 0.92);
  });
  const buffer = Buffer.from(dataUrl.split(',')[1], 'base64');
  for (let index = 0; index < COUNT; index += 1) {
    const card = cards(this).nth(index);
    for (let slot = 0; slot < 2; slot += 1) {
      await card.locator('.os-image-slot input[accept="image/*"]').nth(slot).setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer });
      await expect(card.locator('.os-image-slot-filled')).toHaveCount(slot + 1);
    }
  }
});

Then('the order sheet should be saved with twelve garments', async function () {
  await expect(this.page.getByText('Order sheet saved with 12 items').first()).toBeVisible({ timeout: 60000 });
  const client = await this.api('Store Manager');
  const body = await (await client.get(`${API_URL}/oms/invoices/sent/${this.draftInvoice}`)).json();
  await client.dispose();
  const invoice = body.data.invoice || body.data;
  expect(invoice.orderSheet.items).toHaveLength(COUNT);
});

When('I sign out', async function () {
  await this.page.waitForTimeout(800);
  await this.page.getByRole('button', { name: 'Logout' }).click();
});

Then('there should be no unsaved order sheet for it', async function () {
  await this.page.goto(this.rolePath('Order Sheet'));
  await expect(this.page.locator('select').first()).toBeVisible();
  await this.page.waitForTimeout(1500);
  await expect(this.page.getByTestId('sheet-draft').filter({ hasText: this.draftInvoice })).toHaveCount(0);
});
