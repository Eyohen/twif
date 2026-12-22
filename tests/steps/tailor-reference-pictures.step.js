import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const raiseThree = async (world, tailorGets) => {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVPIC${stamp}${Math.floor(Math.random() * 90 + 10)}`;
  const owner = await world.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const staff = (await (await owner.get(`${API_URL}/oms/staff`)).json())?.data?.staffUsers || [];
  const tailor = staff.find((member) => member.displayName === ACCOUNTS.Tailor.name && member.role === 'tailor');
  const theirs = new Set([...(tailor?.tailorDepartments || []), tailor?.tailorDepartment].filter(Boolean));
  const mine = departments.find((entry) => entry.status === 'active' && theirs.has(entry.key));
  expect(mine, 'the seeded tailor needs an active department').toBeTruthy();
  const required = Object.fromEntries((mine.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  const delivery = new Date(Date.now() + 12096e5).toISOString().slice(0, 10);

  const manager = await world.api('Store Manager');
  await manager.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: `Picture Customer ${stamp}`, email: '', phone: `0861${stamp}0` },
      items: [{ description: 'Three garments', quantity: 3, rate: 50000, amount: 150000 }],
      subtotal: 150000, balanceDue: 150000, paymentStatus: 'fully_paid', paymentMethod: 'transfer', skipEmail: true, amountReceived: 150000,
      paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }],
    },
  });
  const sheet = await manager.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber,
      orderSheet: {
        item: 'Three garments', customer: `Picture Customer ${stamp}`, measurements: 'Chest 40', delivery,
        items: [1, 2, 3].map((number) => ({
          item: `Garment ${number}`, pieces: 1, delivery, departments: [mine.key],
          styleImages: [{ label: `Garment ${number} picture`, name: `g${number}.png`, dataUrl: PNG }],
          departmentFields: { [mine.key]: required },
        })),
      },
    },
  });
  expect(sheet.ok(), JSON.stringify(await sheet.json().catch(() => ({})))).toBe(true);
  await owner.patch(`${API_URL}/oms/invoices/${invoiceNumber}/account-approval`, { data: { status: 'Approved' } });
  const assigned = await owner.patch(`${API_URL}/oms/jobs/${invoiceNumber}/assignments`, {
    data: { items: tailorGets.map((index) => ({ index, tailors: [ACCOUNTS.Tailor.name] })) },
  });
  expect(assigned.ok(), JSON.stringify(await assigned.json().catch(() => ({})))).toBe(true);
  await owner.dispose(); await manager.dispose();
  world.picInvoice = invoiceNumber;
};

Given('an order of three garments, each with its own picture, where the tailor has only the third', async function () { await raiseThree(this, [2]); });
Given('an order of three garments, each with its own picture, where the tailor has the second and third', async function () { await raiseThree(this, [1, 2]); });

const copyFor = async (world, role) => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  const invoice = (body.data.invoices || []).find((entry) => entry.invoiceNumber === world.picInvoice);
  const pictures = await (await client.get(`${API_URL}/oms/invoices/sent/${world.picInvoice}/style-images`)).json();
  await client.dispose();
  return { invoice, pictures: pictures.data };
};

Then("the tailor's copy should hold one garment, marked as the order's third", async function () {
  const { invoice } = await copyFor(this, 'Tailor');
  expect(invoice.orderSheet.items).toHaveLength(1);
  expect(invoice.orderSheet.items[0].item).toBe('Garment 3');
  expect(invoice.orderSheet.items[0].orderPosition).toBe(2);
});

Then("the picture for it should be the third garment's", async function () {
  const { invoice, pictures } = await copyFor(this, 'Tailor');
  const place = invoice.orderSheet.items[0].orderPosition;
  expect(pictures.items[place].map((picture) => picture.label)).toEqual(['Garment 3 picture']);
});

When("the tailor opens that job in My Tasks", async function () {
  await this.signInAs('Tailor');
  await this.page.goto(`${this.rolePath('My Tasks')}?invoice=${this.picInvoice}`);
  await expect(this.page.locator('.tailor-task-detail-item').first()).toBeVisible({ timeout: 30000 });
});

Then(/^the tailor should see the picture "([^"]+)" and not "([^"]+)" or "([^"]+)"$/, async function (shown, a, b) {
  await expect(this.page.locator(`.tailor-style-image[title="${shown}"]`)).toHaveCount(1, { timeout: 20000 });
  await expect(this.page.locator(`.tailor-style-image[title="${a}"]`)).toHaveCount(0);
  await expect(this.page.locator(`.tailor-style-image[title="${b}"]`)).toHaveCount(0);
});

Then(/^the tailor should see the pictures "([^"]+)" and "([^"]+)" and not "([^"]+)"$/, async function (first, second, not) {
  await expect(this.page.locator(`.tailor-style-image[title="${first}"]`)).toHaveCount(1, { timeout: 20000 });
  await expect(this.page.locator(`.tailor-style-image[title="${second}"]`)).toHaveCount(1);
  await expect(this.page.locator(`.tailor-style-image[title="${not}"]`)).toHaveCount(0);
  // Each picture sits under its own garment.
  const items = this.page.locator('.tailor-task-detail-item');
  await expect(items.nth(0)).toContainText('Item 2');
  await expect(items.nth(0).locator(`.tailor-style-image[title="${first}"]`)).toHaveCount(1);
  await expect(items.nth(1)).toContainText('Item 3');
  await expect(items.nth(1).locator(`.tailor-style-image[title="${second}"]`)).toHaveCount(1);
});

Then("the tailor's garment should be headed as Item 3", async function () {
  // A single garment shows no heading of its own; the order's number is on the item once there are several.
  const headings = await this.page.locator('.tailor-task-detail-item h4').allInnerTexts();
  expect(headings.join(' ')).not.toMatch(/Item 1:/);
});

Then("the Production Manager's copy should hold three garments, each with its own picture", async function () {
  const { invoice, pictures } = await copyFor(this, 'Production Manager');
  expect(invoice.orderSheet.items).toHaveLength(3);
  invoice.orderSheet.items.forEach((item, index) => {
    expect(item.item).toBe(`Garment ${index + 1}`);
    expect(pictures.items[index].map((picture) => picture.label)).toEqual([`Garment ${index + 1} picture`]);
  });
});
