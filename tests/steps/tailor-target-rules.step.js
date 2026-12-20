import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';
import { createRequire } from 'node:module';
import { raiseOrder } from './department-ready.step.js';

const requireFromServer = createRequire(import.meta.url);
const targets = requireFromServer('../../../server/utils/tailorTargets.js');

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


const itemOf = async (world) => {
  const client = await world.api();
  const body = await (await client.get(`${API_URL}/oms/invoices/sent`)).json();
  await client.dispose();
  return (body?.data?.invoices || []).find((invoice) => invoice.invoiceNumber === world.readyInvoice).orderSheet.items[0];
};

const assignPieces = async (world, pieces, dueDate = day(0)) => {
  const client = await world.api('Production Manager');
  const response = await client.patch(`${API_URL}/oms/jobs/${world.readyInvoice}/assignments`, {
    data: { items: [{ index: 0, tailorAssignments: [{ tailor: ACCOUNTS.Tailor.name, department: world.readyDepartments.mine, pieces, dueDate }] }] },
  });
  expect(response.ok(), JSON.stringify(await response.json().catch(() => ({})))).toBe(true);
  await client.dispose();
};

Then("this week's jobs for the tailor should list it as Delayed, allocated today", async function () {
  const job = (await jobsFor(this, day(0))).find((entry) => entry.invoiceNumber === this.readyInvoice);
  expect(job, 'the job is listed in the week it was allocated').toBeTruthy();
  expect(job.items[0].timing).toBe('Delayed');
  expect(job.allocatedAt.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  expect(job.items[0].allocatedAt.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
});

Then("last week's figure should not have changed", async function () { expect(await figureFor(this, day(-8))).toBe(this.lastWeekBefore); });
Then("last week's jobs for the tailor should not list it", async function () {
  expect((await jobsFor(this, day(-8))).some((entry) => entry.invoiceNumber === this.readyInvoice)).toBe(false);
});

Given(/^an approved order of (\d+) pieces whose only department is the tailor's, with (\d+) piece given to the tailor$/, async function (pieces, given) {
  await raiseOrder(this, { withOtherDepartment: false, pieces: Number(pieces) });
  await assignPieces(this, Number(given));
});

When(/^Production gives the tailor all (\d+) pieces$/, async function (pieces) {
  await assignPieces(this, Number(pieces));
});

Then("the tailor's pieces on it should be recorded as 2 batches of 1 and 2, each with the day it was given", async function () {
  const line = (await itemOf(this)).tailorAssignments[0];
  expect(line.allocations.map((batch) => batch.pieces)).toEqual([1, 2]);
  for (const batch of line.allocations) expect(batch.at.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  expect(line.assignedAt).toBe(line.allocations[0].at);
});

// ---- The rule itself, on fixed dates ----
const NAME = ACCOUNTS.Tailor.name;
const DEPARTMENT = 'tailoring';
const at = (date, time = '10:00:00') => `${date}T${time}+01:00`;

const jobOf = ({ batches, dueDate = '', readyAt, pieces }) => ({
  status: 'Ready',
  readyAt: readyAt || '',
  items: [{
    pieces,
    tailors: [NAME],
    departments: [DEPARTMENT],
    departmentReady: { [DEPARTMENT]: true },
    departmentReadyAt: { [DEPARTMENT]: readyAt },
    tailorReadyAt: { [NAME]: readyAt },
    tailorAssignments: [{
      tailor: NAME, department: DEPARTMENT, pieces, dueDate,
      ...(batches ? { allocations: batches.map((batch) => ({ at: at(batch.date), pieces: batch.pieces })), assignedAt: at(batches[0].date) } : {}),
    }],
  }],
});

const counted = (world, weekDay) => targets.completedIn([world.rule.job], targets.asTailor(NAME, { tailorDepartments: [DEPARTMENT] }), targets.weekBounds(targets.weekStartOf(new Date(at(weekDay)))));

Given(/^a piece given to the tailor on "([^"]+)", due on "([^"]+)" and marked ready on "([^"]+)"$/, function (given, due, ready) {
  this.rule = { job: jobOf({ batches: [{ date: given, pieces: 1 }], dueDate: due, readyAt: at(ready, '15:00:00'), pieces: 1 }), due, ready: at(ready, '15:00:00') };
});

Given(/^an order created on "([^"]+)" with a piece given to the tailor on "([^"]+)", due on "([^"]+)" and marked ready on "([^"]+)"$/, function (created, given, due, ready) {
  this.rule = { job: { ...jobOf({ batches: [{ date: given, pieces: 1 }], dueDate: due, readyAt: at(ready, '15:00:00'), pieces: 1 }), createdAt: at(created) }, due, ready: at(ready, '15:00:00') };
});

Given(/^a garment of 5 pieces with 3 given to the tailor on "([^"]+)" and 2 more on "([^"]+)", all marked ready on "([^"]+)"$/, function (first, second, ready) {
  this.rule = { job: jobOf({ batches: [{ date: first, pieces: 3 }, { date: second, pieces: 2 }], dueDate: '2026-12-31', readyAt: at(ready, '15:00:00'), pieces: 5 }), due: '2026-12-31', ready: at(ready, '15:00:00') };
});

Given(/^a piece with no allocation day, due on "([^"]+)" and marked ready on "([^"]+)"$/, function (due, ready) {
  this.rule = { job: jobOf({ dueDate: due, readyAt: at(ready, '15:00:00'), pieces: 1 }), due, ready: at(ready, '15:00:00') };
});

Then(/^it should be counted in the week of "([^"]+)"$/, function (weekDay) { expect(counted(this, weekDay)).toBe(1); });
Then(/^it should not be counted in the week of "([^"]+)"$/, function (weekDay) { expect(counted(this, weekDay)).toBe(0); });
Then(/^(\d+) pieces should be counted in the week of "([^"]+)"$/, function (pieces, weekDay) { expect(counted(this, weekDay)).toBe(Number(pieces)); });
Then('it should be On Time', function () { expect(targets.timingOf(this.rule.due, this.rule.ready)).toBe('On Time'); });
Then('it should be Delayed', function () { expect(targets.timingOf(this.rule.due, this.rule.ready)).toBe('Delayed'); });

Then("the tailor's figure for this week should equal the pieces in this week's jobs", async function () {
  const figure = await figureFor(this, day(0));
  const listed = (await jobsFor(this, day(0))).reduce((sum, job) => sum + (job.pieces || 0), 0);
  expect(listed).toBe(figure);
});
