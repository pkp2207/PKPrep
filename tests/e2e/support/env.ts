// Shared by playwright.config.ts (webServer env) and the specs. All values are placeholders:
// the e2e suite runs with no real Firebase, Gemini or Vapi credentials.
export const E2E_PORT = 3100;

/** Webhook secret the e2e server is started with. Specs only ever send other values. */
export const E2E_VAPI_SECRET = "e2e-placeholder-webhook-secret";
