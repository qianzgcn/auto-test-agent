import { test, expect } from '@playwright/test';

test('添加待办', async ({ page }) => {
  await page.goto('/todomvc/#/');

});

