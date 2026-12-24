import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const jobsFor = async (world, query = '') => {
  const client = await world.api('Tailor');
  const body = await (await client.get(`${API_URL}/oms/invoices/sent${query}`)).json();
  await client.dispose();
  return body?.data?.invoices || [];
};
const mentions = (invoice, name) => JSON.stringify(invoice.orderSheet || {}).includes(JSON.stringify(name));

Then("the tailor's production list should hold only jobs that name them", async function () {
  this.tailorName = 'Segun';
  this.productionList = await jobsFor(this, '?production=true');
  expect(this.productionList.length).toBeGreaterThan(0);
  for (const invoice of this.productionList) {
    expect(mentions(invoice, this.tailorName), `${invoice.invoiceNumber} names ${this.tailorName}`).toBe(true);
  }
});
Then('it should include every one of their jobs in the ordinary list', async function () {
  const ordinary = (await jobsFor(this)).filter((invoice) => mentions(invoice, this.tailorName));
  const held = new Set(this.productionList.map((invoice) => invoice.invoiceNumber));
  for (const invoice of ordinary) expect(held.has(invoice.invoiceNumber), `${invoice.invoiceNumber} missing`).toBe(true);
});

Then('each summary card should say how many tasks its pieces come to', async function () {
  const notes = this.page.getByTestId('kpi-tasks');
  await expect(notes).toHaveCount(3, { timeout: 20000 });
  for (const text of await notes.allInnerTexts()) expect(text).toMatch(/pieces · \d+ tasks?/);
});
