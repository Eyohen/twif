import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { API_URL } from '../support/world.js';

const serverRequire = createRequire(new URL('../../../server/package.json', import.meta.url));
const { phoneKey, samePhone } = serverRequire('./utils/phone.js');
const seven = () => String(Math.floor(Math.random() * 9000000) + 1000000);
const database = () => {
  serverRequire('dotenv').config({ path: new URL('../../../server/.env', import.meta.url).pathname });
  return serverRequire('./models');
};

Then('these numbers should all be recognised as one number', function (table) {
  const numbers = table.raw().map((row) => row[0]);
  const keys = new Set(numbers.map(phoneKey));
  expect([...keys]).toEqual(['2348012345678']);
});
Then(/^Nigerian mobile prefixes (.+) should each match their \+234 form$/, function (list) {
  for (const prefix of list.split(',').map((entry) => entry.trim())) {
    const rest = `${seven()}`.padEnd(7, '1');
    expect(samePhone(`${prefix}${rest}`, `+234${prefix.slice(1)}${rest}`), prefix).toBe(true);
  }
});
Then('these pairs should not be recognised as the same number', function (table) {
  for (const [a, b] of table.raw()) expect(samePhone(a, b), `${a} vs ${b}`).toBe(false);
});

const makePair = async (world) => {
  const db = database();
  const tail = seven();
  world.mergeTail = tail;
  const stamp = Date.now();
  world.mergeKeep = await db.Customer.create({ fullName: `Merge Keep ${tail}`, phone: `0803${tail}`, email: `keep${tail}@twif.test`, category: 'New', portalToken: `mk${stamp}${tail}`, measurements: { chest: '40' } });
  world.mergeGone = await db.Customer.create({ fullName: `Merge Gone ${tail}`, phone: `+234803${tail}`, email: `gone${tail}@twif.test`, category: 'New', portalToken: `mg${stamp}${tail}`, measurements: { waist: '34' }, storeCreditBalance: 5000 });
  world.mergeDb = db;
};
Given('two profiles of one person, one with 080 and one with +234 for the same number', async function () { await makePair(this); });
Given('the second profile has an invoice, store credit and a measurement the first lacks', async function () {
  {
    this.mergeInvoice = `INVMG${seven()}`;
    await this.mergeDb.SentInvoice.create({
      invoiceNumber: this.mergeInvoice, customerName: this.mergeGone.fullName, customerEmail: this.mergeGone.email, customerPhone: this.mergeGone.phone,
      customerId: this.mergeGone.id, store: 'lekki', total: 1000, payload: { invoiceNumber: this.mergeInvoice },
    }).catch(async (error) => { throw new Error(`could not make the invoice: ${error.message}`); });
  }
});
Given('two profiles with genuinely different phone numbers', async function () {
  await makePair(this);
  await this.mergeGone.update({ phone: `0803${seven()}` });
});

When('the Owner checks the customer records', async function () {
  const client = await this.api('Owner');
  this.report = (await (await client.get(`${API_URL}/oms/customers/duplicates`)).json()).data;
  await client.dispose();
});
Then('that pair should be listed as sharing a phone number', function () {
  const group = this.report.phoneDuplicates.find((entry) => entry.customers.some((customer) => customer.id === this.mergeKeep.id));
  expect(group, 'a phone group holding the pair').toBeTruthy();
  expect(group.customers.map((customer) => customer.id).sort()).toEqual([this.mergeKeep.id, this.mergeGone.id].sort());
});

const merge = async (world, role) => {
  const client = await world.api(role);
  const response = await client.post(`${API_URL}/oms/customers/merge`, { data: { keepId: world.mergeKeep.id, mergeId: world.mergeGone.id } });
  world.mergeStatus = response.status();
  world.mergeBody = await response.json().catch(() => ({}));
  await client.dispose();
};
When('the Admin merges the second profile into the first', async function () { await merge(this, 'Administrator'); expect(this.mergeStatus, JSON.stringify(this.mergeBody)).toBe(200); });
When('the Owner tries to merge them', async function () { await merge(this, 'Owner'); });
When('the Store Manager tries to merge them', async function () { await merge(this, 'Store Manager'); });

Then('the first profile should hold the invoice, the combined store credit and both measurements', async function () {
  const keep = await this.mergeDb.Customer.findByPk(this.mergeKeep.id);
  const invoice = await this.mergeDb.SentInvoice.findOne({ where: { invoiceNumber: this.mergeInvoice } });
  expect(invoice.customerId).toBe(keep.id);
  expect(Number(keep.storeCreditBalance)).toBe(5000);
  expect(keep.measurements.chest).toBe('40');
  expect(keep.measurements.waist).toBe('34');
});
Then('the second profile should be archived and no longer listed as a duplicate', async function () {
  const gone = await this.mergeDb.Customer.findByPk(this.mergeGone.id);
  expect(gone.category).toBe('Archived');
  expect(gone.measurements.profile.mergedInto).toBe(this.mergeKeep.id);
});
Then('the pair should no longer be offered for merging', async function () {
  const client = await this.api('Owner');
  const report = (await (await client.get(`${API_URL}/oms/customers/duplicates`)).json()).data;
  await client.dispose();
  expect(report.phoneDuplicates.some((entry) => entry.customers.some((customer) => customer.id === this.mergeKeep.id))).toBe(false);
});
Then('the merge should be refused because the numbers differ', async function () {
  expect(this.mergeStatus).toBe(409);
  const gone = await this.mergeDb.Customer.findByPk(this.mergeGone.id);
  expect(gone.category).not.toBe('Archived');
});
Then('the merge should be refused as not allowed', function () { expect(this.mergeStatus).toBe(403); });
