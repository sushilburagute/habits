import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function create(page: Page) {
  await page.getByRole("button", { name: "Create habit", exact: true }).first().click();
  await page.locator("#habit-name").fill("Read poetry");
  await page.locator("#habit-target").fill("2");
  await page.getByText("Log my first check-in now").click();
  await page.getByRole("dialog").getByRole("button", { name: "Create habit" }).click();
  await expect(page.getByRole("button", { name: /Read poetry Today 1 \/ 2/ })).toBeVisible();
}

async function accessibility(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  expect(results.violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary])])).toEqual([]);
}

test("landing, cross-tab check-ins, navigation and offline reload", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator(".year-day")).toHaveCount(371);
  await accessibility(page);
  await page.getByRole("button", { name: "Start tracking" }).first().click();
  await create(page);
  await accessibility(page);
  const other = await context.newPage();
  await other.goto("/#today");
  await other.getByRole("button", { name: /Read poetry Today 1 \/ 2/ }).click();
  await expect(page.getByRole("button", { name: /Read poetry Today 2 \/ 2/ })).toBeVisible();
  await page.getByRole("button", { name: /Undo check-in/ }).click();
  await page.getByRole("link", { name: "Week" }).click();
  await expect(page.locator("[data-day]")).toHaveCount(84);
  await page.getByRole("button", { name: "3D" }).click();
  await page.locator("[data-day]").nth(82).click();
  await page.locator("#correction").fill("2");
  await page.getByRole("button", { name: "Save count" }).click();
  await expect(page.locator("[data-day]").nth(82)).toHaveAttribute("aria-label", /2 logged/);
  await page.goBack();
  await expect(page).toHaveURL(/#today$/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: /Read poetry Today 1 \/ 2/ }).click();
  await expect(page.getByRole("button", { name: /Read poetry Today 2 \/ 2/ })).toBeVisible();
  await page.getByRole("link", { name: "Stats" }).click();
  await expect(page.getByText("Total check-ins", { exact: true })).toBeVisible();
});

test("mobile settings, command check-in, schedule editing and details", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await page.goto("/#today");
  await create(page);
  await page.getByRole("button", { name: "Appearance and settings" }).click();
  await page.getByText("AMOLED").click();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search actions").fill("poetry");
  await expect(page.getByRole("button", { name: /Check in .*Read poetry/ })).toBeVisible();
  await page.getByLabel("Search actions").press("Enter");
  await expect(page.getByRole("button", { name: /Read poetry Today 2 \/ 2/ })).toBeVisible();
  await page.getByRole("button", { name: "Manage Read poetry" }).click();
  await page.getByText("Edit habit", { exact: true }).click();
  await page.locator("#habit-schedule").selectOption({ label: "Days per week" });
  await page.locator("#weekly-goal").fill("3");
  await page.getByText("Save changes").click();
  await page.getByRole("link", { name: "Overall" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/amoled/);
  await expect(page.getByRole("button", { name: "Details for Read poetry" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await accessibility(page);
  await page.getByRole("button", { name: "Details for Read poetry" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a blocked database shows recovery instructions", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", {
    get() { throw new DOMException("Blocked", "SecurityError"); },
  }));
  await page.goto("/#today");
  await expect(page.getByRole("alert")).toContainText("site storage");
});
