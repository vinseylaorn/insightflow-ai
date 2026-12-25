import { test, expect } from "@playwright/test";
test("ask, inspect, export, pin and manage a Khmer conversation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore demo dashboard" }).click();
  await expect(page.locator(".kpi")).toHaveCount(8, { timeout: 20000 });
  await page.getByRole("button", { name: "Open AI Assistant" }).click();
  await page.getByLabel("Ask a question").fill("បង្ហាញក្រាហ្វការលក់ ៧ ថ្ងៃចុងក្រោយ");
  await page.getByLabel("Send", { exact: true }).click();
  const chat = page.locator(".assistant");
  await expect(chat.locator(".reply")).toContainText("ចំណូល", {
    timeout: 15000,
  });
  await expect(chat.locator(".reply")).toContainText("Mock");
  await chat.getByTitle("View data").click();
  await expect(chat.locator("tbody tr")).toHaveCount(7);
  await chat.getByTitle("View data").click();
  await chat.getByRole("combobox", { name: "Visualization" }).click();
  await chat.getByRole("option", { name: "Bar", exact: true }).click();
  await expect(
    chat.getByRole("combobox", { name: "Visualization" }),
  ).toHaveText("Bar");
  await chat.getByTitle("Save to dashboard").click();
  await expect(page.locator(".pinned canvas")).toBeVisible();
  for (const format of ["PNG", "Excel"]) {
    const waiting = page.waitForEvent("download");
    await chat.getByTitle(format, { exact: true }).click();
    expect((await waiting).suggestedFilename()).toContain(
      format === "PNG" ? ".png" : ".xlsx",
    );
  }
  await chat.getByTitle("Maximize").click();
  await expect(page.locator(".assistant.large")).toBeVisible();
  await page.screenshot({ path: "test-results/chat.png" });
  await chat.getByTitle("New conversation").click();
  await chat.getByTitle("History").click();
  page.once("dialog", (d) => d.accept("Daily sales"));
  await chat.getByTitle("Rename").first().click();
  await expect(chat.getByText("Daily sales")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await chat.getByTitle("Delete").first().click();
  await expect(chat.getByText("No conversations yet")).toBeVisible();
  await chat.getByTitle("Minimize").click();
  await expect(page.locator(".pinned canvas")).toBeVisible();
  await page.getByTitle("Remove", { exact: true }).click();
  await expect(page.locator(".pinned")).toHaveCount(0);
});

test("demo sales prompt, follow-up, and PDF print view", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore demo dashboard" }).click();
  await page.getByRole("button", { name: "Open AI Assistant" }).click();
  await page.getByText("How much did I sell today?").click();
  await expect(page.locator(".reply")).toContainText("USD");
  await expect(page.locator(".reply strong").first()).toContainText("USD");
  await page.getByLabel("Ask a question").fill("ចុះម្សិលមិញវិញ?");
  await page.getByLabel("Send", { exact: true }).click();
  await expect(page.locator(".reply").last()).toContainText("ចំណូល");
  await page.evaluate(() => {
    window.print = () => {
      document
        .querySelector(".print-target")
        ?.setAttribute("data-printed", "yes");
    };
  });
  await page.getByTitle("PDF", { exact: true }).last().click();
  await expect(page.locator("[data-printed=yes]")).toHaveCount(1);
  await page
    .locator("[data-printed=yes]")
    .evaluate((el) => el.classList.add("print-target"));
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-target table")).toBeVisible();
  const pdf = await page.pdf({ format: "A4", path: "test-results/print.pdf" });
  expect(pdf.length).toBeGreaterThan(4000);
});
