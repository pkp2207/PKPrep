import { expect, test } from "@playwright/test";

const PROTECTED = ["/", "/interview", "/interview/abc", "/interview/abc/feedback"];

test.describe("auth gating without a session", () => {
  for (const path of PROTECTED) {
    test(`${path} redirects to /sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in$/);
      await expect(page.getByRole("heading", { level: 1, name: "Sign in to PKPrep" })).toBeVisible();
    });
  }
});

test.describe("auth gating with a tampered session cookie", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: "session", value: "tampered.session.cookie", url: baseURL! }]);
  });

  for (const path of PROTECTED) {
    test(`${path} redirects to /sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in$/);
    });
  }

  test("the sign-in page itself still renders (no redirect loop)", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to PKPrep" })).toBeVisible();
  });
});
