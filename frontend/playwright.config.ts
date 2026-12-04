import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

const backend = resolve(__dirname, "../backend");
const url = process.env.E2E_DATABASE_URL;
if (!url) throw new Error("Use npm run test:e2e to prepare the test database");

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  use: {
    baseURL: "http://127.0.0.1:3003",
    browserName: "chromium",
    viewport: { width: 1280, height: 800 },
  },
  webServer: [
    {
      command: "npm run start:dev",
      cwd: backend,
      env: { DATABASE_URL: url, PORT: "3002" },
      url: "http://127.0.0.1:3002/api/v1/health",
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npx next dev -p 3003",
      cwd: __dirname,
      env: { API_URL: "http://127.0.0.1:3002/api/v1" },
      url: "http://127.0.0.1:3003/sign-in",
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
