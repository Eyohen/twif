import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { raiseOrder } from './department-ready.step.js';

const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

const figureFor = async (world, weekDay) => {
  const client = await world.api('Owner');
  const body = await (await client.get(`${API_URL}/oms/tailor-targets?week=${weekDay}`)).json();
  await client.dispose();
  return (body.data.tailors || []).find((row) => row.name === ACCOUNTS.Tailor.name)?.completed ?? 0;
};

const startedWithDue = async (world, dueDate) => {
  await raiseOrder(world, { withOtherDepartment: false });
  const client = await world.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/jobs/${world.readyInvoice}/assignments`, {
    data: { items: [{ index: 0, tailorAssignments: [{ tailor: ACCOUNTS.Tailor.name, department: world.readyDepartments.mine, pieces: 1, dueDate }] }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
};

Given("an approved order whose only department is the tailor's, which the tailor has started and is due this week", async function () {
  await startedWithDue(this, day(0));
});

Given("an approved order whose only department is the tailor's, which the tailor has started and is due last week", async function () {
  await startedWithDue(this, day(-8));
});

Given("this week's completed figure for the tailor is noted", async function () { this.thisWeekBefore = await figureFor(this, day(0)); });
Given("last week's completed figure for the tailor is noted", async function () { this.lastWeekBefore = await figureFor(this, day(-8)); });

Then("this week's figure should not have changed", async function () { expect(await figureFor(this, day(0))).toBe(this.thisWeekBefore); });
Then("this week's figure should have gone up by {int}", async function (by) { expect(await figureFor(this, day(0))).toBe(this.thisWeekBefore + by); });
Then("last week's figure should have gone up by {int}", async function (by) { expect(await figureFor(this, day(-8))).toBe(this.lastWeekBefore + by); });

When('the Production Manager confirms the job ready', async function () {
  const client = await this.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/tracking/order-sheet/${this.readyToken}`, { data: { status: 'Ready' } });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
});

const jobsFor = async (world, weekDay) => {
  const client = await world.api('Tailor');
  const body = await (await client.get(`${API_URL}/oms/tailor-targets/me/jobs?week=${weekDay}`)).json();
  await client.dispose();
  return body.data.jobs || [];
};

Then("last week's jobs for the tailor should list it as finished after its due date", async function () {
  const job = (await jobsFor(this, day(-8))).find((entry) => entry.invoiceNumber === this.readyInvoice);
  expect(job, 'the job is listed in the week it was due').toBeTruthy();
  expect(job.dueDate).toBe(day(-8));
  expect(new Date(job.completedAt).getTime()).toBeGreaterThan(new Date(`${job.dueDate}T23:59:59+01:00`).getTime());
});

Then("this week's jobs for the tailor should not list it", async function () {
  expect((await jobsFor(this, day(0))).some((entry) => entry.invoiceNumber === this.readyInvoice)).toBe(false);
});
