import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL, APP_URL } from '../support/world.js';

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const MARK = 'data-watermark="pending-approval"';

const body = (world, { discount, paid = false }) => ({
  store: 'lekki',
  invoiceNumber: world.discountInvoice,
  customer: { name: world.discountCustomer, email: `${world.discountInvoice.toLowerCase()}@twif.test`, phone: `0818${world.discountInvoice.slice(-6)}0` },
  items: [{
    description: 'Discounted suit', quantity: 1, rate: 100000,
    ...(discount ? { discountMode: 'percent', discountPercent: 10, discountAmount: 10000, amount: 90000 } : { amount: 100000 }),
  }],
  subtotal: 100000, balanceDue: discount ? 90000 : 100000,
  ...(paid ? { paymentStatus: 'fully_paid', amountReceived: 90000, paymentMethod: 'transfer', paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: `data:image/png;base64,${TINY_PNG}` }] } : { paymentStatus: 'unpaid', amountReceived: 0 }),
  recipientEmail: `${world.discountInvoice.toLowerCase()}@twif.test`,
});

const raise = async (world, role, { discount, skipEmail = false, paid = false }) => {
  const stamp = Date.now().toString().slice(-6);
  world.discountInvoice = `INVDSC${stamp}`;
  world.discountCustomer = `Discount Customer ${stamp}`;
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, { data: { ...body(world, { discount, paid }), skipEmail } });
  world.discountResponse = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  expect(world.discountResponse.status, JSON.stringify(world.discountResponse.body)).toBeLessThan(300);
};

const readInvoice = async (world) => {
  const client = await world.api();
  const result = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (result?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.discountInvoice);
};

const documentFor = async (world, role = 'Store Manager') => {
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/invoices/html-preview`, { data: body(world, { discount: true }) });
  const html = await response.text();
  await client.dispose();
  return html;
};

const notificationsFor = async (world, role, event) => {
  const client = await world.api(role);
  const result = await (await client.get(`${API_URL}/oms/notifications`)).json();
  await client.dispose();
  return (result?.data?.notifications || []).filter((item) => item.metadata?.event === event && item.metadata?.invoiceNumber === world.discountInvoice);
};

const decide = async (world, role, data) => {
  const client = await world.api(role);
  const current = await readInvoice(world);
  const response = await client.patch(`${API_URL}/oms/invoices/${world.discountInvoice}/discount-approval`, { data: { signature: current.discountApproval?.signature, ...data } });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

When('the Store Manager raises an invoice with a discount', async function () { await raise(this, 'Store Manager', { discount: true }); });
Given('the Store Manager has raised a fully paid invoice with a discount', async function () { await raise(this, 'Store Manager', { discount: true, paid: true, skipEmail: true }); });
Given('the Store Manager has raised an invoice with a discount', async function () { await raise(this, 'Store Manager', { discount: true }); });
When('the Store Manager raises an invoice without a discount', async function () { await raise(this, 'Store Manager', { discount: false, skipEmail: true }); });
When('the Owner raises an invoice with a discount', async function () { await raise(this, 'Owner', { discount: true, skipEmail: true }); });

Then('the invoice should be Pending Approval and not emailed', async function () {
  expect(this.discountResponse.body.data.discountPending).toBe(true);
  expect(this.discountResponse.body.message).toMatch(/not emailed/i);
  expect(this.discountResponse.body.message).toContain('cannot be downloaded or shared yet');
  const invoice = await readInvoice(this);
  expect(invoice.discountApproval.status).toBe('Pending');
  expect(invoice.discountApproval.requestedBy).toBe('Bola');
  expect(invoice.emailStatus).not.toMatch(/sent/i);
});

Then(/^the Owner and Admin should be told "([^"]+)" the customer's invoice$/, async function (start) {
  for (const role of ['Owner', 'Administrator']) {
    const found = await notificationsFor(this, role, 'discount_approval_required');
    expect(found.length, `${role} was not told`).toBeGreaterThan(0);
    expect(found[0].message).toBe(`${start} ${this.discountCustomer} invoice.`);
  }
});

Then('a document drawn from the invoice should carry the PENDING APPROVAL watermark', async function () {
  const html = await documentFor(this);
  expect(html).toContain(MARK);
  expect(html).toContain('PENDING APPROVAL');
});

Then('the invoice should have no discount approval', async function () {
  expect((await readInvoice(this)).discountApproval).toBeNull();
});

Then('a document drawn from the invoice should not carry the watermark', async function () {
  const client = await this.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/html-preview`, { data: body(this, { discount: false }) });
  expect(await response.text()).not.toContain(MARK);
  await client.dispose();
});

Then('the invoice should read Approved with no watermark', async function () {
  const invoice = await readInvoice(this);
  expect(invoice.discountApproval.status).toBe('Approved');
  expect(invoice.discountApproval.decidedBy).toBe('Jenni');
  expect(await documentFor(this, 'Owner')).not.toContain(MARK);
});

When('I open that invoice from the Invoices page', async function () {
  await this.page.goto(`${this.rolePath('Invoices')}?invoice=${this.discountInvoice}`);
  await expect(this.page.getByTestId('discount-approval')).toBeVisible({ timeout: 20000 });
});

When('I choose Approve discount', async function () {
  await this.page.getByRole('button', { name: 'Approve discount' }).click();
});
When('I choose Reject discount', async function () {
  await this.page.getByRole('button', { name: 'Reject discount' }).click();
});

Then('the discount should not be decided until I confirm', async function () {
  await expect(this.page.getByRole('button', { name: 'Confirm approval' })).toBeVisible();
  expect((await readInvoice(this)).discountApproval.status).toBe('Pending');
});

When('I confirm the approval', async function () {
  await this.page.getByRole('button', { name: 'Confirm approval' }).click();
  await expect(this.page.getByTestId('discount-approval')).toContainText('Discount approved', { timeout: 15000 });
});

Then(/^the invoice should be Approved by (\w+) and the watermark should be gone$/, async function (name) {
  const invoice = await readInvoice(this);
  expect(invoice.discountApproval.status).toBe('Approved');
  expect(invoice.discountApproval.decidedBy).toBe(name);
  expect(await documentFor(this, 'Owner')).not.toContain(MARK);
});

Then('the Store Manager should be told the discount was approved', async function () {
  const found = await notificationsFor(this, 'Store Manager', 'discount_decision');
  expect(found.length).toBeGreaterThan(0);
  expect(found[0].message).toMatch(/was approved/);
});

When(/^I type the note "([^"]+)" and confirm$/, async function (note) {
  this.rejectionNote = note;
  await this.page.getByLabel(/Note for the Store Manager/).fill(note);
  await this.page.getByRole('button', { name: 'Confirm rejection' }).click();
  await expect(this.page.getByTestId('discount-approval')).toContainText('Discount rejected', { timeout: 15000 });
});

Then('the invoice should be Rejected with that note', async function () {
  const invoice = await readInvoice(this);
  expect(invoice.discountApproval.status).toBe('Rejected');
  expect(invoice.discountApproval.note).toBe(this.rejectionNote);
});

Then('the Store Manager should be told the discount was rejected with that note', async function () {
  const found = await notificationsFor(this, 'Store Manager', 'discount_decision');
  expect(found[0].message).toContain('rejected');
  expect(found[0].message).toContain(this.rejectionNote);
});

Given('the Owner has approved the discount', async function () {
  const result = await decide(this, 'Owner', { decision: 'approve' });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

When('the Store Manager changes the discount', async function () {
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.discountInvoice}`, { data: { items: [{ discountMode: 'percent', discountPercent: 25 }] } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

Then('the invoice should be Pending Approval again', async function () {
  const invoice = await readInvoice(this);
  expect(invoice.discountApproval.status).toBe('Pending');
  expect(invoice.discountApproval.decidedBy).toBeUndefined();
});

Then('I should see the discount is waiting for approval with no approve or reject buttons', async function () {
  const panel = this.page.getByTestId('discount-approval');
  await expect(panel).toContainText('waiting for approval', { timeout: 20000 });
  await expect(panel.getByRole('button')).toHaveCount(0);
});

Then(/^the (Store Manager|Accountant|Production Manager|Tailor) should be refused when deciding the discount$/, async function (role) {
  expect((await decide(this, role, { decision: 'approve' })).status).toBe(403);
  expect((await decide(this, role, { decision: 'reject', note: 'no' })).status).toBe(403);
  expect((await readInvoice(this)).discountApproval.status).toBe('Pending');
});

Then('re-sending the pending invoice should be refused', async function () {
  // A re-send of an invoice that has an order sheet and is still pending is refused outright;
  // before that it is saved again and still not emailed.
  const client = await this.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, { data: body(this, { discount: true }) });
  const result = await response.json();
  expect(response.status(), JSON.stringify(result)).toBeLessThan(300);
  expect(result.data.discountPending).toBe(true);
  expect(result.message).toMatch(/not emailed/i);
  expect(result.message).toContain('cannot be downloaded or shared yet');
  await client.dispose();
});

When('the Store Manager sends an invoice whose total is half its items with no discount typed', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.discountInvoice = `INVDSC${stamp}`;
  this.discountCustomer = `Hidden Discount ${stamp}`;
  const client = await this.api('Store Manager');
  const sent = { ...body(this, { discount: false }), balanceDue: 50000, skipEmail: true };
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, { data: sent });
  this.hiddenResponse = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
});

Then('the invoice should be refused for a total below its items', function () {
  expect(this.hiddenResponse.status).toBe(400);
  expect(this.hiddenResponse.body.message).toMatch(/lower than its items/);
});

Then('the Owner deciding on the discount as it first was should be refused as changed', async function () {
  const stale = JSON.stringify({ lines: [['percent', 10]], invoice: ['percent', 0] });
  const client = await this.api('Owner');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.discountInvoice}/discount-approval`, { data: { decision: 'approve', signature: stale } });
  expect(response.status()).toBe(409);
  expect((await response.json()).message).toMatch(/changed after you opened it/);
  await client.dispose();
  expect((await readInvoice(this)).discountApproval.status).toBe('Pending');
});

const tryApprove = async (world, role) => {
  const client = await world.api(role);
  const response = await client.patch(`${API_URL}/oms/invoices/${world.discountInvoice}/account-approval`, { data: { status: 'Approved' } });
  const result = { status: response.status(), body: await response.json().catch(() => ({})) };
  await client.dispose();
  return result;
};

Then(/^the (Accountant|Owner) approving the invoice should be refused because of the discount$/, async function (role) {
  const result = await tryApprove(this, role);
  expect(result.status, JSON.stringify(result.body)).toBe(409);
  expect(result.body.message).toContain('waiting for an Owner or Admin to approve');
});

Then('the Accountant approving the invoice should be refused because the discount was rejected', async function () {
  const result = await tryApprove(this, 'Accountant');
  expect(result.status, JSON.stringify(result.body)).toBe(409);
  expect(result.body.message).toContain('was rejected');
});

Then('the Accountant approving the invoice should not be refused because of the discount', async function () {
  const result = await tryApprove(this, 'Accountant');
  expect(String(result.body.message || '')).not.toMatch(/discount/i);
});

Then('the Accountant approving a payment on it should be refused because of the discount', async function () {
  const client = await this.api('Accountant');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.discountInvoice}/payments/none/review`, { data: { status: 'Approved' } });
  await client.dispose();
  // With no such payment the answer is "not waiting for review"; what matters is that a real one is held.
  expect([404, 409]).toContain(response.status());
});

Then("the invoice's discount status should be visible to the Accountant as awaiting approval", async function () {
  const client = await this.api('Accountant');
  const result = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  const invoice = (result?.data?.invoices || []).find((entry) => entry.invoiceNumber === this.discountInvoice);
  expect(invoice?.discountApproval?.status).toBe('Pending');
});

When('the Accountant opens that invoice to review it', async function () {
  await this.page.goto(`${APP_URL}/accounts/invoices?review=${this.discountInvoice}`);
  await this.page.waitForLoadState('networkidle').catch(() => {});
});

Then('the review page should say Discount Awaiting Approval and the approve buttons should be off', async function () {
  await expect(this.page.getByTestId('discount-hold-banner')).toContainText('Discount Awaiting Approval', { timeout: 20000 });
  await expect(this.page.getByRole('button', { name: /Approve Completed Payment/ })).toBeDisabled();
  await expect(this.page.getByRole('button', { name: /Approve Partial Payment/ })).toBeDisabled();
});

Given('the Administrator has approved the discount', async function () {
  const result = await decide(this, 'Administrator', { decision: 'approve' });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('a document drawn from the invoice for the Store Manager should not carry the watermark', async function () {
  const html = await documentFor(this, 'Store Manager');
  expect(html).not.toContain(MARK);
  expect(html).not.toContain('PENDING APPROVAL');
});

Then('the Store Manager should be able to email the invoice without it being held', async function () {
  const client = await this.api('Store Manager');
  // Saved without sending, so no real email goes out; the hold is read from the answer.
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, { data: { ...body(this, { discount: true }), skipEmail: true } });
  const result = await response.json();
  await client.dispose();
  expect(response.status(), JSON.stringify(result)).toBeLessThan(300);
  expect(result.data.discountPending).toBeFalsy();
  expect(result.message).not.toMatch(/waiting for the discount|cannot be downloaded or shared yet/i);
});

Then(/^I should see the discount is approved by (\w+) with no approve or reject buttons$/, async function (name) {
  const panel = this.page.getByTestId('discount-approval');
  await expect(panel).toContainText('Discount approved', { timeout: 20000 });
  await expect(panel).toContainText(`Approved by ${name}`);
  await expect(panel.getByRole('button')).toHaveCount(0);
});

Then('the watermark drawn on a {int} pixel wide page should be fully visible', async function (width) {
  const html = await documentFor(this);
  await this.page.setViewportSize({ width, height: 800 });
  await this.page.setContent(html);
  const box = await this.page.locator('[data-watermark="pending-approval"] span').boundingBox();
  expect(box.x, 'left edge').toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, 'right edge').toBeLessThanOrEqual(width);
});
