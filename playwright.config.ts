import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  use: { baseURL: "http://127.0.0.1:4332", channel: process.env.PLAYWRIGHT_CHANNEL },
  webServer: {
    command: "node node_modules/astro/bin/astro.mjs build && node scripts/serve-output.ts --port 4332",
    url: "http://127.0.0.1:4332",
    timeout: 60_000,
  },
});
