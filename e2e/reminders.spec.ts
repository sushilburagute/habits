import { expect, test } from "@playwright/test";

test("reminders require opt-in and are sent once per scheduled day", async ({ page }) => {

  await page.clock.setFixedTime(new Date("2026-12-12T09:00:00+05:30"));
  await page.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
    Notification.requestPermission = async () => "granted" as const;
    ServiceWorkerRegistration.prototype.showNotification = async function (title, options) {
      const sent = JSON.parse(sessionStorage.getItem("sent") ?? "[]");
      sessionStorage.setItem("sent", JSON.stringify([...sent, [title, options?.body]]));
    };
  });
  await page.goto("/#today");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.getByRole("button", { name: "Create habit", exact: true }).first().click();
  await page.locator("#habit-name").fill("Stretch");
  await page.locator("#reminder").fill("09:00");
  await page.getByRole("dialog").getByRole("button", { name: "Create habit" }).click();
  const sent = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("sent") ?? "[]"));
  expect(await sent()).toEqual([]);
  const settings = page.getByRole("button", { name: "Appearance and settings" });
  await settings.click();
  await page.getByText("Enable reminders", { exact: true }).click();
  await expect.poll(sent).toEqual([["Time to check in", "Stretch"]]);
  await page.reload();
  await settings.click();
  await page.getByText("Disable reminders", { exact: true }).click();
  await expect(page.getByText("Reminders disabled.")).toBeVisible();
  expect(await sent()).toHaveLength(1);
});
