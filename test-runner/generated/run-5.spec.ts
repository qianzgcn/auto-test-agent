import { test, expect } from '@playwright/test';

test('清空所有待办', async ({ page }) => {
  await page.goto('/todomvc/#/');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('第一个待办');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('第二个待办');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  await page.getByRole('listitem').filter({ hasText: '第一个待办' }).getByLabel('Toggle Todo').click();
  await page.getByRole('listitem').filter({ hasText: '第二个待办' }).getByLabel('Toggle Todo').click();
  await page.getByRole('button', { name: 'Clear completed' }).click();
});

