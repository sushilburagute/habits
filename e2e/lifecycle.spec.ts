import { expect, test, type Page } from "@playwright/test";

async function manage(page: Page, name: string, action: string) {
  await page.getByRole("button", { name: "Manage " + name, exact: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

test("create from a template, edit, reorder, focus, archive, restore and delete", async ({ page }) => {
  await page.goto("/#today");
  const button = (name: string) => page.getByRole("button", { name, exact: true }).first();
  const dialog = page.getByRole("dialog");
  await button("Create habit").click();
  await dialog.getByRole("button", { name: "Drink water" }).click();
  await expect(page.locator("#habit-target")).toHaveValue("8");
  await dialog.getByRole("button", { name: "Create habit" }).click();
  await expect(button("Manage Drink water")).toBeVisible();

  await button("Create habit").click();
  await page.locator("#habit-name").fill("Draw");
  await dialog.getByRole("button", { name: "Create habit" }).click();
  await manage(page, "Draw", "Move up");
  const first = page.getByRole("button", { name: /^Manage / }).first();
  await expect(first).toHaveAccessibleName("Manage Draw");
  await page.reload();
  await expect(first).toHaveAccessibleName("Manage Draw");

  await manage(page, "Draw", "Edit habit");
  await page.locator("#habit-name").fill("Sketch");
  await button("Save changes").click();
  await page.getByRole("button", { name: "Sketch Today 0 / 1 Check in" }).click();
  await expect(page.getByRole("button", { name: "Sketch Today 1 / 1 Done" })).toBeVisible();
  await button("Focus").click();
  await expect(button("Manage Sketch")).toBeHidden();
  await expect(button("Manage Drink water")).toBeVisible();
  await button("Exit focus").click();

  await manage(page, "Sketch", "Archive habit");
  await page.getByText("Archived (1)", { exact: true }).click();
  await manage(page, "Sketch", "Restore habit");
  await expect(page.getByRole("button", { name: "Sketch Today 1 / 1 Done" })).toBeVisible();
  await manage(page, "Sketch", "Delete habit");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(button("Manage Sketch")).toBeVisible();
  await manage(page, "Sketch", "Delete habit");
  await dialog.getByRole("button", { name: "Delete habit" }).click();
  await expect(button("Manage Sketch")).toBeHidden();
  await expect(button("Manage Drink water")).toBeVisible();
});

test("pause and resume a routine on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/#today");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Create habit", exact: true }).first().click();
  await dialog.getByRole("button", { name: "Morning walk" }).click();
  await dialog.getByRole("button", { name: "Create habit" }).click();
  await expect(page.getByRole("heading", { name: "Morning", exact: true })).toBeVisible();
  await manage(page, "Morning walk", "Edit habit");
  await dialog.getByRole("button", { name: "Add pause" }).click();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Not scheduled today (1)").click();
  await expect(page.getByText(/Paused/)).toBeVisible();
  await manage(page, "Morning walk", "Edit habit");
  await dialog.getByRole("button", { name: "Remove pause 1" }).click();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Morning walk Today 0 / 1 Check in" })).toBeVisible();
});
