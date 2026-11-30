import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_URL } from '../support/world.js';

Given('two tailors named Zebulon and Quillon exist', async function () {
  const stamp = Date.now().toString().slice(-6);
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const department = departments.find((entry) => entry.status === 'active');
  this.extraTailorIds = [];
  this.searchNames = [`Zebulon ${stamp}`, `Quillon ${stamp}`];
  for (const [index, name] of this.searchNames.entries()) {
    const created = await owner.post(`${API_URL}/oms/staff`, {
      data: { displayName: name, fullName: name, phone: `084${index}${stamp}0`, pin: 'probe26', role: 'tailor', store: 'production', tailorDepartments: [department.key], tailorGrade: '2' },
    });
    const body = await created.json();
    expect(created.status(), body?.message).toBe(201);
    this.extraTailorIds.push(body?.data?.staffUser?.id);
  }
  await owner.dispose();
});

When('I type {string} in the tailor search', async function (text) {
  const box = this.page.getByLabel('Search tailors by name');
  await expect(box).toBeVisible({ timeout: 20000 });
  await box.pressSequentially(text, { delay: 20 });
});
When('I clear the tailor search', async function () {
  await this.page.getByLabel('Search tailors by name').fill('');
});

const listed = async (page) => page.locator('.tailor-log-table tbody tr td:first-child').allInnerTexts();

Then('only tailors named like Zebulon should be listed', async function () {
  await expect(async () => {
    const names = await listed(this.page);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name.toLowerCase()).toContain('zebulon');
    expect(names.some((name) => name.includes(this.searchNames[0]))).toBe(true);
    expect(names.some((name) => name.includes(this.searchNames[1]))).toBe(false);
  }).toPass({ timeout: 10000 });
});
Then('both extra tailors should be listed again', async function () {
  await expect(async () => {
    const names = (await listed(this.page)).join('|');
    expect(names).toContain(this.searchNames[0]);
    expect(names).toContain(this.searchNames[1]);
  }).toPass({ timeout: 10000 });
});
Then('the list should say no tailor matches', async function () {
  await expect(this.page.getByText(/No tailor matches/)).toBeVisible();
  await expect(this.page.locator('.tailor-log-table')).toHaveCount(0);
});
