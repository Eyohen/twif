import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const isList = (url) => /\/oms\/(invoices\/sent(\?|$))/.test(url);

When('the Overview has finished loading', async function () {
  await this.page.waitForLoadState('networkidle');
  this.listRequests = 0;
  this.page.on('request', (request) => { if (request.method() === 'GET' && isList(request.url())) { this.listRequests += 1; (this.listUrls ||= []).push(request.url()); } });
});

When('I move to the Customers page and back to the Overview', async function () {
  await this.page.getByRole('link', { name: 'Customers', exact: true }).first().click();
  await this.page.waitForLoadState('networkidle');
  await this.page.getByRole('link', { name: 'Overview', exact: true }).first().click();
  await this.page.waitForLoadState('networkidle');
});

Then('the invoice and production lists should not have been requested again', async function () {
  expect(this.listRequests, JSON.stringify(this.listUrls)).toBe(0);
});
