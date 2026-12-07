import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:1430",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1100 },
    screenshot: "only-on-failure",
  },
  reporter: "list",
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 1430",
    url: "http://127.0.0.1:1430",
    env: { DARAEI_TEST: "1" },
    reuseExistingServer: false,
    timeout: 30000,
  },
});
