import { expect, test, type Page } from "@playwright/test";

import { gotoHydrated } from "./support/page";

/** Records (and blocks) any request that would reach Firebase / Google APIs. */
async function trackFirebaseRequests(page: Page): Promise<string[]> {
  const requests: string[] = [];
  await page.route(/googleapis\.com|firebaseapp\.com|identitytoolkit/, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  return requests;
}

test.describe("sign-in page", () => {
  test("renders heading and labelled fields", async ({ page }) => {
    await gotoHydrated(page, "/sign-in");

    await expect(page).toHaveTitle(/Sign in/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to PKPrep" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
  });

  test("password show/hide toggle works", async ({ page }) => {
    await gotoHydrated(page, "/sign-in");

    const password = page.getByLabel("Password", { exact: true });
    await password.fill("not-a-real-value");
    await expect(password).toHaveAttribute("type", "password");

    const show = page.getByRole("button", { name: "Show password" });
    await expect(show).toHaveAttribute("aria-pressed", "false");
    await show.click();

    const hide = page.getByRole("button", { name: "Hide password" });
    await expect(hide).toHaveAttribute("aria-pressed", "true");
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("not-a-real-value");

    await hide.click();
    await expect(page.getByRole("button", { name: "Show password" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    await expect(password).toHaveAttribute("type", "password");
  });

  test("empty submit makes no Firebase request", async ({ page }) => {
    const firebaseRequests = await trackFirebaseRequests(page);

    await gotoHydrated(page, "/sign-in");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/sign-in$/);
    expect(firebaseRequests).toEqual([]);
  });

  // FINDING: validation messages never render. See the note on the sign-up equivalent below.
  test.fixme("empty submit shows required messages", async ({ page }) => {
    await gotoHydrated(page, "/sign-in");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page.getByText("Enter a valid email address")).toBeVisible();
    await expect(page.getByText("Enter your password")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  });
});

test.describe("sign-up page", () => {
  test("renders heading and labelled fields", async ({ page }) => {
    await gotoHydrated(page, "/sign-up");

    await expect(page).toHaveTitle(/Create account/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Create your PKPrep account" })
    ).toBeVisible();
    await expect(page.getByLabel("Name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });

  test("password show/hide toggle works", async ({ page }) => {
    await gotoHydrated(page, "/sign-up");

    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("type", "password");

    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(password).toHaveAttribute("type", "text");
  });

  test("empty and invalid submits make no Firebase request", async ({ page }) => {
    const firebaseRequests = await trackFirebaseRequests(page);

    await gotoHydrated(page, "/sign-up");
    const submit = page.getByRole("button", { name: "Create account" });

    await submit.click();
    await page.getByLabel("Name").fill("Test User");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await submit.click();

    // Validation failed, so the form never left the page and never reached Firebase.
    await expect(page).toHaveURL(/\/sign-up$/);
    await expect(submit).toBeEnabled();
    expect(firebaseRequests).toEqual([]);
  });

  // FINDING (app bug, not fixed here): the zod messages never render, so a failed submit looks
  // like nothing happened (WCAG 3.3.1 Error Identification, A; also aria-invalid stays "false").
  // components/FormField.tsx (line 36) wraps the field in react-hook-form's `Controller`, but
  // the shadcn helpers it renders (`FormLabel`, `FormControl`, `FormMessage` in
  // components/ui/form.tsx, `useFormField` at line 45) read the field name from
  // `FormFieldContext`, which only the shadcn `FormField` wrapper (ui/form.tsx line 32) sets.
  // Without it the name is undefined, `getFieldState(undefined)` has no error and
  // `FormMessage` returns null. Fix: use ui/form's `FormField` instead of `Controller` (or
  // wrap the `Controller` in `FormFieldContext.Provider`), then remove `test.fixme` below.
  test.fixme("empty submit shows zod messages", async ({ page }) => {
    await gotoHydrated(page, "/sign-up");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Enter your name")).toBeVisible();
    await expect(page.getByText("Enter a valid email address")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  });

  test.fixme("short password shows its message and nothing else", async ({ page }) => {
    await gotoHydrated(page, "/sign-up");
    await page.getByLabel("Name").fill("Test User");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Use at least 8 characters")).toBeVisible();
    await expect(page.getByText("Enter your name")).toHaveCount(0);
    await expect(page.getByText("Enter a valid email address")).toHaveCount(0);
  });
});
