import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

const listFor = async (world, role) => {
  const client = await world.api(role);
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return body?.data?.invoices || [];
};

Given('more than a hundred invoices exist', { timeout: 300000 }, async function () {
  let have = (await listFor(this, 'Owner')).length;
  const manager = await this.api('Store Manager');
  const stamp = Date.now().toString().slice(-6);
  for (let index = 0; have <= 100; index += 1, have += 1) {
    const response = await manager.post(`${API_URL}/oms/invoices/send-email`, {
      data: {
        store: 'lekki', invoiceNumber: `INVCAP${stamp}${index}`,
        customer: { name: `Cap Test ${stamp}${index}`, phone: `0896${stamp}${String(index).padStart(2, '0')}`.slice(0, 11) },
        items: [{ description: 'Shirt', quantity: 1, rate: 1000, amount: 1000 }],
        subtotal: 1000, balanceDue: 1000, paymentStatus: 'unpaid', paymentMethod: 'transfer', skipEmail: true,
      },
    });
    expect(response.ok(), await response.text()).toBe(true);
  }
  await manager.dispose();
});

When("the Owner's invoices are loaded", async function () {
  this.loadedInvoices = await listFor(this, 'Owner');
});

Then('more than a hundred invoices should come back', async function () {
  expect(this.loadedInvoices.length).toBeGreaterThan(100);
});
