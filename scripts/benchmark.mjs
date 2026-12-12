import { chromium } from "@playwright/test";
import { preview } from "vite";
import { performance } from "node:perf_hooks";

const server = await preview({ configFile: false, preview: { port: 4192, host: "127.0.0.1", strictPort: true } });
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ timezoneId: "Asia/Kolkata", reducedMotion: "reduce" });
  page.on("console", message => {
    if (message.text().startsWith("Read ")) console.log(message.text());
  });
  await page.addInitScript(() => {
    for (const api of [IDBObjectStore.prototype, IDBIndex.prototype]) {
      const getAll = api.getAll;
      api.getAll = function (...args) {
        const start = performance.now();
        const request = getAll.apply(this, args);
        request.addEventListener("success", () => {
          console.log("Read " + request.result.length + " " + this.name + " rows in " + Math.round(performance.now() - start) + " ms");
        });
        return request;
      };
    }
  });
  await page.goto("http://127.0.0.1:4192/#today");
  await page.getByText("Build your first habit").waitFor();
  const total = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("habits");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const first = new Date(today);
    first.setFullYear(today.getFullYear() - 5);
    const dates = [];
    for (const date = new Date(first); date < today; date.setDate(date.getDate() + 1)) {
      dates.push(date.toISOString().slice(0, 10));
    }
    for (let i = 0; i < 100; i++) {
      const id = "bench-" + i;
      const tx = db.transaction(["habits", "ticks", "years"], "readwrite");
      tx.objectStore("habits").add({ id, name: "Practice " + i, color: "blue",
        createdAt: first.getTime(), updatedAt: first.getTime(), sortOrder: i });
      const years = new Map();
      for (const date of dates) {
        tx.objectStore("ticks").add({ habitId: id, date, count: 1 });
        const year = date.slice(0, 4);
        if (!years.has(year)) years.set(year, {});
        years.get(year)[date.slice(5)] = 1;
      }
      for (const [year, counts] of years) tx.objectStore("years").add({ habitId: id, year, counts });
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
    }
    db.close();
    return dates.length * 100;
  });
  console.log("100 habits,", total, "prior daily records");
  async function timed(label, action, result) {
    const start = performance.now();
    await action();
    await result.waitFor();
    console.log(label, Math.round(performance.now() - start), "ms to visible result");
  }
  const row = page.getByRole("button", { name: /Practice 0 Today 0 \/ 1/ });
  await timed("Today reload", () => page.reload(), row);
  const ms = await row.evaluate(element => new Promise(resolve => {
    const start = performance.now();
    const observer = new MutationObserver(() => {
      if (!element.textContent.includes("1 / 1")) return;
      observer.disconnect();
      resolve(performance.now() - start);
    });
    setTimeout(() => { observer.disconnect(); resolve(NaN); }, 5000);
    observer.observe(element, { characterData: true, subtree: true, childList: true });
    element.click();
  }));
  if (!Number.isFinite(ms)) throw Error("Check-in did not complete");
  console.log("Click to committed DOM count", ms.toFixed(1), "ms");
  for (const route of ["Week", "Overall", "Stats"]) {
    await timed(route, async () => {
      await page.locator('nav a[href="#' + route.toLowerCase() + '"]').click();
      if (route === "Overall") await page.locator('[aria-label="Previous year"]').waitFor();
    },
      route === "Stats" ? page.getByText("Total check-ins", { exact: true }) :
        page.locator("[data-depth]").first().locator("[data-day]").nth(route === "Week" ? 83 : 0));
    await page.waitForURL("**/#" + route.toLowerCase());
  }
} finally {
  await browser?.close();
  await server.close();
}
