import { expect, test } from "@playwright/test";

import { E2E_VAPI_SECRET } from "./support/env";

test.describe("404", () => {
  test("unknown path renders the not-found page", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute("href", "/");
  });
});

test.describe("/api/vapi/generate", () => {
  const url = "/api/vapi/generate";

  test("GET is 405", async ({ request }) => {
    const response = await request.get(url);
    expect(response.status()).toBe(405);
  });

  test("POST without a secret is 401", async ({ request }) => {
    const response = await request.post(url, { data: { role: "Engineer" } });
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ success: false });
  });

  test("POST with a wrong X-Vapi-Secret is 401", async ({ request }) => {
    const response = await request.post(url, {
      headers: { "x-vapi-secret": `${E2E_VAPI_SECRET}-wrong` },
      data: { role: "Engineer" },
    });
    expect(response.status()).toBe(401);
  });

  test("POST with a wrong bearer token is 401", async ({ request }) => {
    const response = await request.post(url, {
      headers: { authorization: "Bearer not-the-secret" },
      data: { role: "Engineer" },
    });
    expect(response.status()).toBe(401);
  });
});

test.describe("security headers", () => {
  test("/sign-in sends the baseline hardening headers", async ({ request }) => {
    const response = await request.get("/sign-in");
    expect(response.status()).toBe(200);

    const headers = response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(headers["permissions-policy"]).toBeTruthy();
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});
