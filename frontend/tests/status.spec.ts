import { test, expect } from "@playwright/test";

test("real HTTP path from the web server to both stores", async ({
  page,
  request,
}) => {
  const status = await request.get("/api/status");
  expect(status.status()).toBe(200);
  expect(await status.json()).toEqual({
    status: "ready",
    postgres: "ok",
    redis: "ok",
  });
  await page.goto("/status");
  await expect(page.getByText("All systems operational")).toBeVisible();
  await expect(page.getByText("Operational", { exact: true })).toHaveCount(4);
  const refresh = page.waitForResponse("**/api/status");
  await page.getByRole("button", { name: "Refresh" }).click();
  expect((await refresh).status()).toBe(200);
});

test("mobile Khmer, dark mode and keyboard navigation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/status");
  await expect(page.getByText("All systems operational")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "ខ្មែរ" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "km");
  await page.getByRole("button", { name: "ប្ដូរទៅផ្ទៃងងឹត" }).click();
  await expect(page.getByText("ប្រព័ន្ធទាំងអស់ដំណើរការធម្មតា")).toBeVisible();
  await expect(page.locator(".shell")).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("failed dependency, invalid response and manual recovery", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      status: 503,
      json: { status: "degraded", postgres: "ok", redis: "unavailable" },
    }),
  );
  await page.goto("/status");
  await expect(page.getByText("Service disruption")).toBeVisible();
  await expect(page.getByText("Unavailable", { exact: true })).toHaveCount(1);
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { status: "ready" } }),
  );
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("API unavailable")).toBeVisible();
  await page.unroute("**/api/status");
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("All systems operational")).toBeVisible();
});
