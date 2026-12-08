import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

Then('the section should be titled Weekly Target Record and not Previous weeks', async function () {
  await expect(this.page.getByRole('heading', { name: 'Weekly Target Record' })).toBeVisible({ timeout: 20000 });
  await expect(this.page.getByText(/previous weeks/i)).toHaveCount(0);
});
Then('the first week listed should be this week', async function () {
  await expect(this.page.locator('.target-history tbody tr').first()).toContainText('(this week)', { timeout: 20000 });
});
Then('I should still be on the Tailor List page', async function () {
  await expect(this.page).toHaveURL(/tailor-list/);
  await expect(this.page.getByRole('dialog', { name: /Jobs completed/i })).toBeVisible();
});

const weekJobs = async (world, role, params) => {
  const client = await world.api(role);
  const response = await client.get(`${API_URL}/oms/tailor-targets/me/jobs`, { params });
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), body };
};
const staffIdOf = async (world, name) => {
  const owner = await world.api('Owner');
  const list = (await (await owner.get(`${API_URL}/oms/staff`)).json()).data.staffUsers;
  await owner.dispose();
  return list.find((person) => person.displayName === name && person.role === 'tailor')?.id;
};
When("the Owner asks for Segun's jobs this week", async function () {
  const staffId = await staffIdOf(this, 'Segun');
  expect(staffId).toBeTruthy();
  this.byOwner = await weekJobs(this, 'Owner', { staffId });
  this.byTailor = await weekJobs(this, 'Tailor', {});
});
Then('the jobs should match the ones the tailor sees themselves', async function () {
  expect(this.byOwner.status, JSON.stringify(this.byOwner.body)).toBe(200);
  const numbers = (result) => result.body.data.jobs.map((job) => job.invoiceNumber).sort();
  expect(numbers(this.byOwner)).toEqual(numbers(this.byTailor));
  expect(numbers(this.byOwner).length).toBeGreaterThan(0);
});
Then('asking without naming a tailor should find no tailor', async function () {
  const attempt = await weekJobs(this, 'Owner', {});
  expect(attempt.status).toBe(404);
});

Then('the On-Time Delivery banner should match the jobs listed', async function () {
  const { body } = await weekJobs(this, 'Tailor', {});
  const jobs = body.data.jobs.filter((job) => job.dueDate);
  const finished = (job) => {
    const marks = job.items.flatMap((line) => (line.tailorReadyAt ? [line.tailorReadyAt] : Object.values(line.departmentReadyAt || {}))).map((value) => new Date(value).getTime()).filter(Number.isFinite);
    return marks.length ? new Date(Math.max(...marks)) : new Date(job.completedAt);
  };
  const onTime = jobs.filter((job) => finished(job) <= new Date(`${String(job.dueDate).slice(0, 10)}T23:59:59`)).length;
  const expected = jobs.length ? `${Math.round((onTime / jobs.length) * 100)}%` : '—';
  const value = this.page.locator('small', { hasText: /^On-Time Delivery$/ }).locator('xpath=preceding-sibling::strong');
  await expect(value).toHaveText(expected, { timeout: 20000 });
  expect(jobs.length).toBeGreaterThan(0);
  expect(expected).not.toBe('0%');
});
