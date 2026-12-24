import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const readCard = async (locator) => {
  const value = locator.locator('strong').first();
  await expect(value).not.toHaveText('…', { timeout: 20000 });
  return Number(await value.innerText());
};

const openTasks = async (world, period) => {
  await world.page.goto(world.rolePath('My Tasks'));
  await world.page.waitForLoadState('networkidle');
  await world.page.getByLabel('Filter by date').selectOption({ label: period });
  await world.page.waitForLoadState('networkidle');
};

When('I read the Completed card on My Tasks for {string}', async function (period) {
  await openTasks(this, period);
  const card = this.page.locator('.os-kpi-row-3 > div', { hasText: 'Completed' });
  // The figure settles once the server's list has arrived.
  await expect(async () => {
    this.tasksFigure = await readCard(card);
    await this.page.waitForTimeout(500);
    expect(await readCard(card)).toBe(this.tasksFigure);
  }).toPass({ timeout: 20000 });
});

When('I read the Jobs Completed card on My Log for {string}', async function (period) {
  await this.page.goto(this.rolePath('My Log'));
  await this.page.waitForLoadState('networkidle');
  await this.page.locator('.tailor-period-inline').getByRole('button', { name: period, exact: true }).click();
  this.logFigure = await readCard(this.page.locator('.os-kpi-row > div', { hasText: 'Jobs Completed' }));
});

When('I read the In Progress card on My Tasks for {string}', async function (period) {
  await openTasks(this, period);
  this.tasksFigure = await readCard(this.page.locator('.os-kpi-row-3 > div', { hasText: 'In Progress' }));
});

When('I read the In Progress card on My Log', async function () {
  await this.page.goto(this.rolePath('My Log'));
  await this.page.waitForLoadState('networkidle');
  this.logFigure = await readCard(this.page.locator('.os-kpi-row > div', { hasText: 'In Progress' }));
});

Then('the two figures should be the same', async function () {
  expect(this.tasksFigure, `My Tasks ${this.tasksFigure}, My Log ${this.logFigure}`).toBe(this.logFigure);
});

Then('that figure should include the order just finished', async function () {
  expect(this.tasksFigure).toBeGreaterThanOrEqual(1);
});

Then('that figure should include the order just started', async function () {
  expect(this.tasksFigure).toBeGreaterThanOrEqual(1);
});
