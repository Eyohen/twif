import { Given, When, Then } from '@cucumber/cucumber';
import { expect, request } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

When('I open the details of the first weekly log', async function () {
  await this.page.getByRole('button', { name: /^View details for/i }).first().click();
  await expect(this.page.getByRole('dialog', { name: /Jobs completed/i })).toBeVisible({ timeout: 15000 });
});

Then('the week should list that job with its customer, invoice number and completion date', async function () {
  const panel = this.page.getByRole('dialog', { name: /Jobs completed/i });
  const job = panel.locator('.week-log-job', { hasText: this.readyInvoice });
  await expect(job).toBeVisible({ timeout: 15000 });
  await expect(job).toContainText(this.readyCustomer);
  await expect(job).toContainText(/[Cc]ompleted \d{2} \w{3} \d{4}/);
});

Then('the job should show the department that was worked and the item', async function () {
  const job = this.page.locator('.week-log-job', { hasText: this.readyInvoice });
  await expect(job.locator('.week-log-item').first()).toContainText(/Department/i);
  await expect(job.locator('.week-log-item h4').first()).not.toBeEmpty();
});

Given('another tailor exists', async function () {
  const stamp = Date.now().toString().slice(-6);
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const department = departments.find((entry) => entry.status === 'active');
  this.otherPhone = `0871${stamp}0`;
  const created = await owner.post(`${API_URL}/oms/staff`, {
    data: { displayName: `Other Tailor ${stamp}`, fullName: `Other Tailor ${stamp}`, phone: this.otherPhone, pin: 'probe26', role: 'tailor', store: 'production', tailorDepartments: [department.key], tailorGrade: '2' },
  });
  const body = await created.json();
  expect(created.status(), body?.message).toBe(201);
  this.secondTailorId = body?.data?.staffUser?.id;
  await owner.dispose();
});

const weekJobs = async (token) => {
  const client = await request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  const response = await client.get(`${API_URL}/oms/tailor-targets/me/jobs`);
  const body = await response.json().catch(() => ({}));
  await client.dispose();
  return { status: response.status(), jobs: body?.data?.jobs || [] };
};

When("the other tailor asks for this week's jobs", async function () {
  const client = await request.newContext();
  const login = await (await client.post(`${API_URL}/oms/auth/login`, { data: { phone: this.otherPhone, pin: 'probe26' } })).json();
  await client.dispose();
  expect(login?.data?.token, JSON.stringify(login)).toBeTruthy();
  this.otherWeek = await weekJobs(login.data.token);
});
Then('that job should not be among them', async function () {
  expect(this.otherWeek.status).toBe(200);
  expect(this.otherWeek.jobs.map((job) => job.invoiceNumber)).not.toContain(this.readyInvoice);
});
Then("the first tailor's own list should include it", async function () {
  const own = await weekJobs(await this.staffToken('Tailor'));
  expect(own.status).toBe(200);
  expect(own.jobs.map((job) => job.invoiceNumber)).toContain(this.readyInvoice);
});
Then('the extra tailor is removed', async function () {
  const owner = await this.api('Owner');
  if (this.secondTailorId) await owner.delete(`${API_URL}/oms/staff/${this.secondTailorId}`);
  await owner.dispose();
  expect(ACCOUNTS.Owner).toBeTruthy();
});

Given('I have the {word} signed in through the API', async function (role) { this.apiRole = role; });
Given('I have the {word} {word} signed in through the API', async function (a, b) { this.apiRole = `${a} ${b}`; });
When("they ask for a tailor's weekly jobs", async function () {
  const client = await this.api(this.apiRole);
  this.attempt = await client.get(`${API_URL}/oms/tailor-targets/me/jobs`);
  await client.dispose();
});
Then('the request should be refused as not allowed', async function () {
  expect(this.attempt.status()).toBe(403);
});
