import { defineConfig } from "@playwright/test";

// Runs the built file the way users open it on Windows: from disk, in an installed browser.
// BROWSER_CHANNEL=msedge tests Edge instead of Chrome.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: { trace: "retain-on-failure", channel: process.env.BROWSER_CHANNEL ?? "chrome" },
});
