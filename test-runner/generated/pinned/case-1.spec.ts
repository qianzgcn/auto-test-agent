import { test, expect } from '@playwright/test';

test('添加待办', async ({ page }) => {
  await page.goto('/todomvc/#/');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).fill('Buy milk');
  await page.getByRole('textbox', { name: 'What needs to be done?' }).press('Enter');
  await expect(page.getByText('Buy milk')).toBeVisible();
});

