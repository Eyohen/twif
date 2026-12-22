import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

const push = createRequire(import.meta.url)('../../../server/services/push.service.js');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const roleKey = (label) => label.replace(/^the /, '').trim();

const told = async (world, role, event, invoice) => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}/oms/notifications`)).json();
  await client.dispose();
  return (body.data?.notifications || []).filter((item) => item.metadata?.event === event && item.metadata?.invoiceNumber === invoice);
};

Given('an unpaid invoice raised by the Store Manager', async function () {
  const stamp = Date.now().toString().slice(-6);
  this.coverInvoice = `INVCOV${stamp}`;
  const client = await this.api('Store Manager');
  const response = await client.post(`${API_URL}/oms/invoices/send-email`, {
    data: {
      store: 'lekki', invoiceNumber: this.coverInvoice,
      customer: { name: `Coverage ${stamp}`, email: `cov.${stamp}@twif.test`, phone: `0851${stamp}0` },
      items: [{ description: 'Coverage suit', quantity: 1, rate: 50000, amount: 50000 }],
      subtotal: 50000, balanceDue: 50000, paymentStatus: 'unpaid', skipEmail: true,
    },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When('the Store Manager records a payment on it', async function () {
  const client = await this.api('Store Manager');
  const response = await client.patch(`${API_URL}/oms/invoices/${this.coverInvoice}/payment`, {
    data: { amountReceived: 10000, paymentMethod: 'transfer', paymentEvidence: [{ name: 'receipt.png', type: 'image/png', size: 70, dataUrl: PNG }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When(/^the Production Manager confirms the fabric on it$/, async function () {
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { fabricConfirmed: true } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When("the Owner moves the order's delivery date", async function () {
  const client = await this.api('Owner');
  const next = new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10);
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { delivery: next } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

When("Production moves the tailor's due date", async function () {
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/assignments`, {
    data: { items: [{ index: 0, tailorAssignments: [{ tailor: ACCOUNTS.Tailor.name, department: this.readyDepartments.mine, pieces: 1, dueDate: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10) }] }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

Given("an order the Store Manager raised, with Production still working on it", async function () {
  await raiseOrder(this, { withOtherDepartment: false, raisedBy: 'Store Manager' });
});

Given('the tailor has been given the work', async function () {
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/assignments`, {
    data: { items: [{ index: 0, tailorAssignments: [{ tailor: ACCOUNTS.Tailor.name, department: this.readyDepartments.mine, pieces: 1, dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) }] }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

const eachTold = async function (list, event) {
  const invoice = this.coverInvoice || this.readyInvoice;
  const names = list.split(/,| and /).map((entry) => roleKey(entry)).filter(Boolean);
  for (const name of names) {
    const found = await told(this, name, event, invoice);
    expect(found.length, `${name} was not told "${event}"`).toBeGreaterThan(0);
  }
};
Then(/^the (.+) should each be told "(payment_recorded|fabric_confirmed|due_date_changed)"$/, async function (list, event) { await eachTold.call(this, list, event); });

Then(/^a notification for the (.+) should carry the priority "([^"]+)" and push as (.+)$/, async function (role, priority, urgency) {
  const key = ACCOUNTS[role].role;
  expect(push.priorityOf(key)).toBe(priority);
  const payload = push.payloadFor({ id: 'x', recipientRole: key, message: 'm', metadata: { title: 't' } });
  expect(payload.priority).toBe(priority);
  expect(push.urgencyOf(priority)).toBe(urgency.startsWith('urgent') ? 'high' : 'normal');
  expect(payload.requireInteraction).toBe(urgency === 'urgent and kept on screen');
  // And the notice the API really writes carries it too.
  const client = await this.api(role);
  const body = await (await client.get(`${API_URL}/oms/notifications`)).json();
  await client.dispose();
  const recent = (body.data?.notifications || []).filter((item) => item.metadata?.priority);
  for (const item of recent.slice(0, 20)) expect(item.metadata.priority).toBe(priority);
});
