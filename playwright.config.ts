import { defineConfig, devices } from "@playwright/test";

import { E2E_PORT, E2E_VAPI_SECRET } from "./tests/e2e/support/env";

// Browser smoke tests that need NO credentials: no Firebase, Gemini or Vapi call is made.
//   npm run test:e2e
//
// The app under test is a production build in its own folder (.next-e2e) on port 3100, so a
// running `npm run dev` (port 3000, .next) is never touched. Firebase Admin is deliberately
// left unconfigured: the app initialises it lazily, so every request without a valid session
// is treated as signed out and no network call is made.
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["list"]] : [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next build && npx next start -p ${E2E_PORT}`,
    url: `http://localhost:${E2E_PORT}/sign-in`,
    timeout: 300_000,
    reuseExistingServer: !CI,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      NEXT_DIST_DIR: ".next-e2e",
      // Placeholders only. Empty Firebase Admin values make the session check fail closed
      // (signed out) without any network access, even if the shell has real values set.
      FIREBASE_PROJECT_ID: "",
      FIREBASE_CLIENT_EMAIL: "",
      FIREBASE_PRIVATE_KEY: "",
      GOOGLE_GENERATIVE_AI_API_KEY: "",
      NEXT_PUBLIC_VAPI_WEB_TOKEN: "e2e-placeholder",
      NEXT_PUBLIC_VAPI_WORKFLOW_ID: "",
      NEXT_PUBLIC_VAPI_ASSISTANT_ID: "",
      NEXT_PUBLIC_FIREBASE_API_KEY: "e2e-placeholder",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "e2e.invalid",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "e2e-placeholder",
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "e2e.invalid",
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "0",
      NEXT_PUBLIC_FIREBASE_APP_ID: "1:0:web:e2e",
      VAPI_WEBHOOK_SECRET: E2E_VAPI_SECRET,
    },
  },
});
