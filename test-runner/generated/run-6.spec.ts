import { test, expect } from '@playwright/test';

test('清空所有待办', async ({ page }) => {
  await page.goto('/todomvc/#/');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('Buy milk');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('Buy eggs');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  await page.getByRole('listitem').filter({ hasText: 'Buy milk' }).getByLabel('Toggle Todo').click();
  await page.getByRole('listitem').filter({ hasText: 'Buy eggs' }).getByLabel('Toggle Todo').click();
  await page.getByRole('button', { name: 'Clear completed' }).click();
});

