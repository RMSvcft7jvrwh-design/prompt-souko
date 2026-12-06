const { defineConfig, devices } = require('@playwright/test');

const baseline = process.env.PROMPT_SOUKO_BASELINE;
const server = (port, cwd) => ({
  command: `python3 -m http.server ${port} --bind 127.0.0.1`,
  port,
  cwd
});

module.exports = defineConfig({
  testDir: './tests',
  workers: 2,
  timeout: 15000,
  expect: { timeout: 3000 },
  use: { baseURL: 'http://127.0.0.1:8170', acceptDownloads: true },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone14-webkit', use: { ...devices['iPhone 14'] } }
  ],
  webServer: [server(8170, __dirname), ...(baseline ? [server(8171, baseline)] : [])]
});
