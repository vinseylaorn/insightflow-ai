import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore demo dashboard" }).click();
  await expect(page.locator(".kpi")).toHaveCount(8, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
});
test("period preview and hover, keyboard selection, dismissal and focus", async ({
  page,
}) => {
  const period = page.getByRole("combobox", { name: "Period" });
  const menu = page.getByRole("listbox");
  await period.click();
  await expect(period).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("option", { selected: true }),
  ).toHaveAccessibleName("Last 30 days");
  const week = page.getByRole("option", { name: "Last 7 days" });
  await week.hover();
  await expect(week).toHaveAttribute("data-active", "true");
  await expect(week).toHaveAttribute("aria-selected", "false");
  await page.screenshot({
    path: "test-results/dropdown.png",
    animations: "disabled",
  });
  await page.locator("h1").hover();
  await expect(week).not.toHaveAttribute("data-active", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(period).toBeFocused();
  await period.press("Enter");
  await period.press("Home");
  await period.press("ArrowDown");
  await period.press("ArrowDown");
  await period.press("Enter");
  await expect(period).toHaveText("Last 7 days");
  await period.press("End");
  await expect(period).toHaveAttribute("aria-activedescendant", /-item-7$/);
  await period.press("Tab");
  await expect(menu).toBeHidden();
  await expect(period).toHaveText("Last 7 days");
  const branch = page.getByRole("combobox", { name: "Branch" });
  await branch.press("s");
  await branch.press("Enter");
  await expect(branch).toHaveText("Siem Reap");
  await branch.click();
  await page.locator("h1").click();
  await expect(menu).toBeHidden();
});
test("Khmer menus stay on screen in dark mode on phones", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("button", { name: "Language" }).click();
  await expect(page.getByText("ចំណូលសរុប")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const name of ["អាជីវកម្ម", "សាខា", "រូបិយប័ណ្ណ", "ប្រភេទ", "រយៈពេល"]) {
    const trigger = page.getByRole("combobox", { name, exact: true });
    await trigger.click();
    const menu = page.getByRole("listbox");
    await expect(menu).toBeVisible();
    await expect(menu).toBeInViewport({ ratio: 1 });
    expect(
      await menu.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    if (name === "រយៈពេល") {
      await expect(menu.getByRole("option").last()).toBeInViewport({
        ratio: 1,
      });
      await expect(
        menu.getByRole("option", { selected: true }).locator("small"),
      ).toHaveText(/[០-៩]/);
      await page.screenshot({
        path: "test-results/dropdown-km.png",
        animations: "disabled",
      });
    }
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("profile, alerts, chart style and assistant menus", async ({ page }) => {
  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByText("Stock alerts", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeHidden();
  await page.keyboard.press("Escape");
  await page.locator(".account").click();
  await expect(page.locator("aside .action-list")).toHaveAttribute(
    "data-side",
    "top",
  );
  await page.keyboard.press("Escape");
  const chart = page.getByRole("combobox", { name: "Chart type" });
  await chart.click();
  await page.getByRole("option", { name: "Line", exact: true }).click();
  await expect(chart).toHaveText("Line");
  await page.getByRole("button", { name: "Open AI Assistant" }).click();
  const language = page.getByRole("combobox", { name: "Reply language" });
  await language.click();
  await expect(page.getByRole("listbox")).toHaveAttribute("data-side", "top");
  await page.getByRole("option", { name: "ខ្មែរ" }).click();
  await expect(language).toHaveText("ខ្មែរ");
});

test.describe("touch controls", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  test("choose a custom range and switch branch by touch", async ({ page }) => {
    await page.getByRole("combobox", { name: "Period" }).tap();
    const menu = page.getByRole("listbox");
    await expect(menu).toHaveCSS("animation-name", "none");
    await page.getByRole("option", { name: "Custom range" }).tap();
    await expect(page.locator(".custom input")).toHaveCount(2);
    const branch = page.getByRole("combobox", { name: "Branch" });
    await branch.tap();
    await page.getByRole("option", { name: "Siem Reap" }).tap();
    await expect(branch).toHaveText("Siem Reap");
    await expect(menu).toBeHidden();
  });
});
