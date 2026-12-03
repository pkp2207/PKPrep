import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { gotoHydrated, setTheme } from "./support/page";

// Serious and critical WCAG 2.x A/AA violations fail the suite. Automated scans find only part
// of the problems, so keyboard and screen-reader checks stay manual beyond the focus-order test.
const PAGES = ["/sign-in", "/sign-up"];
const THEMES = ["light", "dark"] as const;

test.describe("accessibility (axe)", () => {
  for (const path of PAGES) {
    for (const theme of THEMES) {
      test(`${path} in ${theme} theme`, async ({ page }) => {
        await setTheme(page, theme);
        await gotoHydrated(page, path);
        await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        const blocking = results.violations.filter(
          (violation) => violation.impact === "serious" || violation.impact === "critical"
        );
        expect(
          blocking.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            targets: violation.nodes.map((node) => node.target.join(" ")),
          }))
        ).toEqual([]);
      });
    }
  }
});

test.describe("keyboard", () => {
  test("/sign-in focus order is email, password, show-password toggle, submit", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Tab order is a keyboard flow; checked on the desktop project.");

    await gotoHydrated(page, "/sign-in");

    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el
          ? {
              tag: el.tagName,
              type: el.getAttribute("type"),
              label: el.getAttribute("aria-label"),
              text: el.textContent?.trim(),
            }
          : null;
      });

    await page.getByLabel("Email").focus();
    expect(await focused()).toMatchObject({ tag: "INPUT", type: "email" });

    await page.keyboard.press("Tab");
    expect(await focused()).toMatchObject({ tag: "INPUT", type: "password" });

    await page.keyboard.press("Tab");
    expect(await focused()).toMatchObject({ tag: "BUTTON", label: "Show password" });

    await page.keyboard.press("Tab");
    expect(await focused()).toMatchObject({ tag: "BUTTON", type: "submit", text: "Sign in" });

    await page.keyboard.press("Tab");
    expect(await focused()).toMatchObject({ tag: "A", text: "Sign up" });
  });

  test("the show-password toggle works from the keyboard", async ({ page, isMobile }) => {
    test.skip(isMobile, "Keyboard flow; checked on the desktop project.");

    await gotoHydrated(page, "/sign-in");
    await page.getByLabel("Password", { exact: true }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });
});
