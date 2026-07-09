import { defineConfig } from '@playwright/test'

/**
 * 用于运行 LLM 生成脚本的 Playwright 配置。
 * 脚本放在 ./generated，由 Python agent 服务写入。
 */
export default defineConfig({
  testDir: './generated',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  reporter: [['json', { outputFile: 'results.json' }], ['list']],
  use: {
    headless: true,
    baseURL: 'https://demo.playwright.dev',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
})
