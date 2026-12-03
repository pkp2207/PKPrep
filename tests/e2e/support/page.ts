import type { Page } from "@playwright/test";

/**
 * Opens a page and waits until React has hydrated it. Forms are client components: a click or
 * submit before hydration is silently lost (or falls back to a native form submit).
 */
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

/** Forces the next-themes theme before any page script runs. */
export async function setTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript((value) => {
    window.localStorage.setItem("theme", value);
  }, theme);
}
