import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// A calendar day as YYYY-MM-DD, counted from today. Local parts, not UTC, so it
// is the day a person at the till would see.
const dayFromToday = (offset) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// The payment route refuses a date after today in UTC, so a past day is built
// from UTC to stay clear of that edge.
const utcDayFromToday = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

const readInvoice = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.dateInvoice);
};

// Asks the browser to print a day the way the app does, so the check does not
// depend on how this machine's Node names the months.
const asShown = (world, day) => world.page.evaluate((value) => new Date(`${value}T00:00:00`)
  .toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), day);

const raiseInvoice = async (world, { paid }) => {
  const stamp = Date.now().toString().slice(-6);
  const invoiceNumber = `INVDATE${stamp}`;
  const customer = `Date Customer ${stamp}`;
  const client = await world.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber,
      customer: { name: customer, email: `date.${stamp}@twif.test`, phone: `0819${stamp}0` },
      items: [{ description: 'Date test suit', quantity: 1, rate: 80000, amount: 80000 }],
      subtotal: 80000, balanceDue: 80000,
      paymentStatus: paid ? 'partial_paid' : 'unpaid',
      paymentMethod: 'transfer', recipientEmail: `date.${stamp}@twif.test`,
      amountReceived: paid || 0,
      ...(paid ? { paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] } : {}),
    },
  });
  // Sending the email fails on a machine with no mail provider, after the
  // invoice is already saved; the saved invoice is what matters here.
  const body = await response.json().catch(() => ({}));
  expect(body?.data?.invoiceNumber, JSON.stringify(body)).toBe(invoiceNumber);
  await client.dispose();
  world.dateInvoice = invoiceNumber;
  world.dateCustomer = customer;
};

When('I start a new invoice', async function () {
  await this.page.getByRole('button', { name: /new invoice/i }).first().click();
  await this.page.waitForSelector('.invoice-item-fields', { timeout: 15000 });
});

Given('a part-paid invoice raised without any due date', async function () {
  await raiseInvoice(this, { paid: 30000 });
});

Given('an invoice raised with nothing paid', async function () {
  await raiseInvoice(this, { paid: 0 });
});

Then('the invoice should have no delivery date yet', async function () {
  const invoice = await readInvoice(this);
  expect(invoice.deliveryDate).toBe('');
  expect(invoice.dueDate, 'the invoice still carries a due date').toBeUndefined();
});

When('the order sheet is made with a delivery date ten days away', async function () {
  this.deliveryDay = dayFromToday(10);
  const client = await this.api('Store Manager');
  // A sheet is refused without a department and that department's required details.
  const departments = (await (await client.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const department = departments.find((entry) => entry.status === 'active');
  expect(department, 'no active department').toBeTruthy();
  const required = Object.fromEntries((department.fields || []).filter((field) => field.required).map((field) => [field.key, 'Test']));
  const response = await client.post(`${API_URL}/oms/tracking/order-sheet`, {
    data: {
      invoiceNumber: this.dateInvoice,
      orderSheet: {
        item: 'Date test suit', customer: this.dateCustomer, measurements: 'Chest 40',
        delivery: this.deliveryDay,
        items: [{ item: 'Date test suit', pieces: 1, delivery: this.deliveryDay, departments: [department.key], departmentFields: { [department.key]: required } }],
      },
    },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When("the order sheet's delivery date is moved to twelve days away", async function () {
  this.deliveryDay = dayFromToday(12);
  const invoice = await readInvoice(this);
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${invoice.trackingToken}`, {
    data: { delivery: this.deliveryDay, items: [{ ...(invoice.orderSheet.items?.[0] || {}), delivery: this.deliveryDay }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

Then('the invoice should report that delivery date', async function () {
  const invoice = await readInvoice(this);
  expect(String(invoice.deliveryDate).slice(0, 10)).toBe(this.deliveryDay);
});

Then('the Orders page should show that delivery date for the order', async function () {
  await this.signInAs('Store Manager');
  await this.page.goto(this.rolePath('Orders'));
  await this.page.waitForLoadState('networkidle');
  const row = this.page.locator('tr:visible', { hasText: this.dateInvoice }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  await expect(row).toContainText(await asShown(this, this.deliveryDay));
});

Then('the invoice should show that delivery date as its Delivery Date', async function () {
  await this.signInAs('Store Manager');
  await this.page.goto(this.rolePath('Invoices'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator(`[aria-label="Actions for ${this.dateInvoice}"]:visible`).first().click();
  await this.page.getByRole('menuitem', { name: /view invoice/i }).or(this.page.getByText('View Invoice', { exact: true })).first().click();
  const hero = this.page.locator('.store-order-hero');
  await expect(hero).toBeVisible({ timeout: 15000 });
  await expect(hero).toContainText('Delivery Date');
  await expect(hero).not.toContainText('Due Date');
  await expect(hero).toContainText(await asShown(this, this.deliveryDay));
});

Then('the invoice should have no first payment date', async function () {
  const invoice = await readInvoice(this);
  expect(invoice.firstPaymentAt).toBeNull();
});

When("the customer's first payment of {int} is recorded as received three days ago", async function (amount) {
  this.firstPaidDay = utcDayFromToday(-3);
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.dateInvoice}/payment`, {
    data: { amountReceived: amount, method: 'transfer', paymentDate: this.firstPaidDay, paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When('a further payment of {int} is recorded as received today', async function (amount) {
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.dateInvoice}/payment`, {
    data: { amountReceived: amount, method: 'transfer', paymentDate: utcDayFromToday(0), paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

Then('the invoice should report the first payment as three days ago', async function () {
  const invoice = await readInvoice(this);
  expect(String(invoice.firstPaymentAt).slice(0, 10)).toBe(this.firstPaidDay);
});

Then("the Orders page should show that first payment date as the order's created date", async function () {
  await this.signInAs('Store Manager');
  await this.page.goto(this.rolePath('Orders'));
  await this.page.waitForLoadState('networkidle');
  const row = this.page.locator('tr:visible', { hasText: this.dateInvoice }).first();
  await expect(row).toBeVisible({ timeout: 20000 });
  const cells = row.locator('td');
  // The Created column is the one before Actions.
  const created = cells.nth((await cells.count()) - 2);
  await expect(created).toHaveText(await asShown(this, this.firstPaidDay));
});

// Labels are set in capitals by the stylesheet, so they are matched without
// regard to case, as a person reads them.
Then('the form should have an Invoice Date field', async function () {
  await expect(this.page.locator('label.os-field', { hasText: /^\s*invoice date\s*$/i }).first()).toBeVisible();
});

Then('the form should have no Due Date field', async function () {
  await expect(this.page.locator('label.os-field', { hasText: /due\s*date/i })).toHaveCount(0);
  expect(await this.bodyText()).not.toMatch(/due date/i);
});
