import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ACCOUNTS, API_URL } from '../support/world.js';

Given('one tailor with a weekly target and one without, the one without being first alphabetically', async function () {
  const stamp = Date.now().toString().slice(-6);
  const owner = await this.api('Owner');
  const departments = (await (await owner.get(`${API_URL}/oms/departments`)).json())?.data?.departments || [];
  const department = departments.find((entry) => entry.status === 'active');
  expect(department, 'needs an active department').toBeTruthy();
  const make = async (name, phone, extra = {}) => {
    const created = await owner.post(`${API_URL}/oms/staff`, {
      data: { displayName: name, fullName: name, phone, pin: 'probe26', role: 'tailor', store: 'production', tailorDepartments: [department.key], tailorGrade: '2', ...extra },
    });
    const body = await created.json();
    expect(created.status(), body?.message).toBe(201);
    return body?.data?.staffUser?.id;
  };
  this.noTargetName = `Aaa No Target ${stamp}`;
  this.targetName = `Zzz With Target ${stamp}`;
  this.extraTailorIds = [
    await make(this.noTargetName, `0831${stamp}0`),
    await make(this.targetName, `0832${stamp}0`, { weeklyTarget: 3 }),
  ];
  await owner.dispose();
});

const namesOnScreen = async (world) => {
  await expect(world.page.locator('.target-row').first()).toBeVisible({ timeout: 15000 });
  return world.page.locator('.target-row .tailor-workload-name').evaluateAll((nodes) => nodes.map((node) => node.firstChild?.textContent?.trim() || ''));
};

Then('the tailor with a target should be listed above the tailor without one', async function () {
  const names = await namesOnScreen(this);
  expect(names).toContain(this.targetName);
  expect(names).toContain(this.noTargetName);
  expect(names.indexOf(this.targetName)).toBeLessThan(names.indexOf(this.noTargetName));
});

Then('no tailor with a target should appear below a tailor without one', async function () {
  await expect(this.page.locator('.target-row').first()).toBeVisible({ timeout: 15000 });
  const withTarget = await this.page.locator('.target-row').evaluateAll((rows) => rows.map((row) => !row.textContent.includes('No target set')));
  const firstWithout = withTarget.indexOf(false);
  expect(firstWithout, 'the list should include tailors without a target').toBeGreaterThan(-1);
  expect(withTarget.slice(firstWithout).includes(true), 'a tailor with a target is listed after one without').toBe(false);
});

Then('the extra tailors are removed', async function () {
  const owner = await this.api('Owner');
  for (const id of this.extraTailorIds || []) await owner.delete(`${API_URL}/oms/staff/${id}`);
  await owner.dispose();
  expect(ACCOUNTS.Owner).toBeTruthy();
});
