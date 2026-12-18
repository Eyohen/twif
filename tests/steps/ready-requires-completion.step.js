import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

const as = async (world, role, work) => {
  const client = await world.api(role);
  const response = await work(client);
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};

const assign = (world, pieces, role = 'Production Manager') => as(world, role, (client) => client.patch(`${API_URL}/oms/jobs/${world.readyInvoice}/assignments`, {
  data: { items: [{ index: 0, tailorAssignments: [{ tailor: ACCOUNTS.Tailor.name, department: world.readyDepartments.mine, pieces }] }] },
}));

const patchSheet = (world, role, data) => as(world, role, (client) => client.patch(`${API_URL}/oms/tracking/order-sheet/${world.readyToken}`, { data }));

const openJob = async (world) => {
  await world.signInAs('Production Manager');
  await world.page.goto(`${world.rolePath('Production')}?invoice=${world.readyInvoice}`);
  await world.page.waitForLoadState('networkidle');
  await expect(world.page.locator('.department-status').first()).toBeVisible({ timeout: 20000 });
};

const readyButton = (world) => world.page.getByRole('button', { name: 'Mark Order as Ready' });

Given('a started order for {int} pieces with {int} given to the tailor', async function (pieces, given) {
  await raiseOrder(this, { withOtherDepartment: false, pieces });
  const result = await assign(this, given);
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

When('all {int} pieces are given to the tailor', async function (pieces) {
  expect((await assign(this, pieces)).status).toBe(200);
});

When('the Production Manager is given one piece fewer and then all {int} again', async function (pieces) {
  expect((await assign(this, pieces - 1)).status).toBe(200);
  expect((await assign(this, pieces)).status).toBe(200);
});

When('the tailor finishes their work on it', async function () {
  const result = await patchSheet(this, 'Tailor', { status: 'Ready' });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('marking it Ready should be refused because {string}', async function (reason) {
  const result = await patchSheet(this, 'Production Manager', { status: 'Ready' });
  expect(result.status, JSON.stringify(result.body)).toBe(409);
  expect(result.body.message).toContain(reason);
});

Then('marking it Ready should succeed', async function () {
  const result = await patchSheet(this, 'Production Manager', { status: 'Ready' });
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('the Production page should not let it be marked Ready, saying {string}', async function (reason) {
  await openJob(this);
  await expect(this.page.getByTestId('not-ready-reason')).toContainText(reason);
  await expect(readyButton(this)).toBeDisabled();
});

Then('the Production Manager should be able to mark it Ready on the Production page', async function () {
  await openJob(this);
  await expect(readyButton(this)).toBeEnabled();
  await readyButton(this).click();
  await this.page.getByRole('button', { name: 'Yes, mark order as ready' }).click();
  await expect(this.page.getByText('Job marked Ready for Collection')).toBeVisible();
});

Then('the Production Manager should be refused when changing its assignments', async function () {
  expect((await assign(this, 1)).status).toBe(409);
});

Then('the Production Manager should be refused when changing its details', async function () {
  expect((await patchSheet(this, 'Production Manager', { status: 'In Progress' })).status).toBe(409);
  expect((await patchSheet(this, 'Production Manager', { productionNote: 'Changed afterwards' })).status).toBe(409);
});

Then('the tailor should be refused when setting it back In Progress', async function () {
  expect((await patchSheet(this, 'Tailor', { status: 'In Progress' })).status).toBe(409);
});

Then('the Production page should show its assignments locked', async function () {
  await openJob(this);
  await expect(this.page.getByText('its assignments can no longer be changed').first()).toBeVisible();
  for (const control of await this.page.locator('.tailor-assign-row select, .tailor-assign-row input, .tailor-assign-remove').all()) {
    await expect(control).toBeDisabled();
  }
});

Then('an Owner should still be able to correct its assignments', async function () {
  const result = await assign(this, 3, 'Owner');
  expect(result.status, JSON.stringify(result.body)).toBe(200);
});

Then('the Production Manager should be refused when changing its fabric', async function () {
  const result = await as(this, 'Production Manager', (client) => client.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/fabrics`, { data: { items: [{ index: 0, fabrics: [] }] } }));
  expect(result.status).toBe(409);
  expect(result.body.message).toContain('locked');
});

Then('an Owner should not be refused when changing its fabric', async function () {
  const result = await as(this, 'Owner', (client) => client.patch(`${API_URL}/oms/jobs/${this.readyInvoice}/fabrics`, { data: { items: [{ index: 0, fabrics: [] }] } }));
  expect(result.body.message || '').not.toContain('locked');
});
