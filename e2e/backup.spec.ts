import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const password = "portable test backup";

async function openBackup(page: Page, action: string) {
  await page.getByRole("button", { name: "Backup and restore" }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

async function seed(page: Page) {
  await page.goto("/#today");
  await page.getByRole("button", { name: "Workspace tools" }).click();
  await page.getByRole("menuitem", { name: "Seed demo data" }).click();
  await expect(page.getByText("Morning Run", { exact: true })).toBeVisible();
}

async function clear(page: Page) {
  await page.getByRole("button", { name: "Workspace tools" }).click();
  await page.getByRole("menuitem", { name: "Reset workspace" }).click();
  await page.getByRole("button", { name: "Delete all habits" }).click();
  await expect(page.getByText("Morning Run", { exact: true })).toHaveCount(0);
}

test("encrypted download, invalid password and restore on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await seed(page);
  await openBackup(page, "Encrypted backup");
  await page.getByLabel("Passphrase", { exact: true }).fill(password);
  await page.getByLabel("Confirm passphrase").fill(password);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download encrypted file" }).click();
  const download = await pending;
  const buffer = await readFile(await download.path());
  expect(buffer.toString()).not.toContain("Morning Run");
  expect(buffer.toString()).not.toContain(password);
  await clear(page);
  const choose = page.waitForEvent("filechooser");
  await openBackup(page, "Import backup");
  await (await choose).setFiles({ name: download.suggestedFilename(), mimeType: "application/json", buffer });
  await page.getByLabel("Passphrase", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Preview backup" }).click();
  await expect(page.getByRole("alert")).toContainText("Cannot unlock");
  await page.getByLabel("Passphrase", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Preview backup" }).click();
  await expect(page.getByRole("dialog")).toContainText("5 habits");
  await expect(page.getByText("Morning Run", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Replace workspace" }).click();
  await expect(page.getByText("Morning Run", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Hydrate 2L", { exact: true })).toBeVisible();
});

test("on-demand encrypted folder sync with real origin-private file handles", async ({ page }) => {
  // Replace only the native picker. Keep reads, writes, encryption and IndexedDB real.
  await page.addInitScript(() => Object.defineProperty(window, "showDirectoryPicker", {
    value: () => navigator.storage.getDirectory(),
  }));
  await seed(page);
  await openBackup(page, "Sync devices");
  await page.getByLabel("Passphrase", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Choose folder" }).click();
  await page.getByLabel("Confirm passphrase").fill(password);
  await page.getByRole("button", { name: "Publish snapshot" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await clear(page);
  // Simulate a new browser profile with an empty workspace and no sync baseline.
  await page.evaluate(() => localStorage.removeItem("habits:folder-base"));
  await openBackup(page, "Sync devices");
  await page.getByLabel("Passphrase", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Choose folder" }).click();
  await expect(page.getByRole("dialog")).toContainText("5 habits");
  await page.getByRole("button", { name: "Replace this workspace" }).click();
  await expect(page.getByText("Morning Run", { exact: true })).toBeVisible();
});
