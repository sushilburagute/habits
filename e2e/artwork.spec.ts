import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";

test("year artwork exports a square and a phone wallpaper without habit names", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 845 });
  await page.goto("/#stats");
  await page.getByRole("button", { name: "Workspace tools" }).click();
  await page.getByRole("menuitem", { name: "Seed demo data" }).click();
  await page.getByRole("button", { name: "Year in pixels" }).click();
  const dialog = page.getByRole("dialog");
  const canvas = dialog.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Activity" })).toHaveValue("");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
  for (const [format, height] of [["square", 1080], ["phone", 1920]] as const) {
    if (format === "phone") await dialog.getByRole("combobox", { name: "Activity" }).selectOption({ label: "Morning Run" });
    await dialog.getByRole("combobox", { name: "Format" }).selectOption(format);
    await expect(canvas).toHaveAttribute("height", String(height));
    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download PNG" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^habits-\d{4}\.png$/);
    const data = await readFile(await file.path());
    expect(data.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(data.readUInt32BE(16)).toBe(1080);
    expect(data.readUInt32BE(20)).toBe(height);
    expect(data.length).toBeGreaterThan(10000);
    expect(data.includes("Morning Run")).toBe(false);
  }
});
