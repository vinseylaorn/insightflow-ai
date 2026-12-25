import { test, expect } from "@playwright/test";
test("Open the demo, filter the ledger and switch to Khmer", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore demo dashboard" }).click();
  await expect(page.locator(".kpi")).toHaveCount(8, { timeout: 20000 });
  await expect(page.locator(".charts canvas").first()).toBeVisible();
  await page.screenshot({ path: "test-results/overview.png" });
  const revenue = page.locator(".amount b").first();
  const old = await revenue.innerText();
  await page.getByRole("combobox", { name: "Branch" }).click();
  await page.getByRole("option", { name: "Siem Reap" }).click();
  await expect(revenue).not.toHaveText(old);
  await page.getByRole("combobox", { name: "Period" }).click();
  await page.getByRole("option", { name: "Last 7 days" }).click();
  await page.getByRole("combobox", { name: "Currency" }).click();
  await page.getByRole("option", { name: "KHR" }).click();
  await expect(revenue).toContainText("KHR", { timeout: 10000 });
  await page.getByRole("button", { name: "Language" }).click();
  await expect(page.getByText("ចំណូលសរុប")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/km.png" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("drill down, paginate and sign out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore demo dashboard" }).click();
  await expect(page.locator(".kpi")).toHaveCount(8, { timeout: 20000 });
  for (const name of [
    "Sales analytics",
    "Revenue & profit",
    "Products",
    "Inventory",
    "Customers",
    "Branches",
  ]) {
    await page
      .locator("nav")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(page.locator(".detail tbody tr").first()).toBeVisible();
    if (name === "Products") {
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.locator(".detail input").fill("Kampot");
      await expect(page.locator(".detail tbody")).toContainText(
        "Kampot Pepper",
      );
    }
  }
  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Welcome back")).toBeVisible();
});
