import { expect, test } from "@playwright/test";

test("Quantiv compares the same forecast horizon across both stock groups", async ({ page }) => {
  await page.goto("/projects/quantiv");
  const comparison = page.getByRole("status", { name: "Forecast comparison" });
  const horizon = page.getByRole("slider", { name: "Forecast horizon" });
  await expect(horizon).toHaveValue("5");
  await expect(comparison).toContainText("1,106 observations");
  await expect(comparison).toContainText("4.36 pp");
  await expect(comparison).toContainText("6.64 pp");
  await expect(comparison).toContainText("34.2%");

  await page.getByRole("img", { name: /Forecast error/ }).hover();
  await expect(horizon).toHaveValue("13");
  await expect(page).toHaveURL(/#options\/13$/);
  await horizon.press("End");
  await expect(comparison).toContainText("46.9%");
  await page.getByRole("button", { name: "Without options" }).click();
  await expect(page).toHaveURL(/#history\/25$/);
  await expect(comparison).toContainText("25 days out");
  await expect(comparison).toContainText("Historical move");
  await expect(comparison).toContainText("9.2%");
});

test("Quantiv discards out-of-range horizons", async ({ page }) => {
  await page.goto("/projects/quantiv#history/26");
  await expect(page.getByRole("button", { name: "With options" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("slider", { name: "Forecast horizon" })).toHaveValue("5");
});

test.describe("Quantiv on a small phone", () => {
  test.use({ viewport: { width: 320, height: 760 }, hasTouch: true });

  test("opens a shared comparison and scrubs by touch without overflowing", async ({ page }) => {
    await page.goto("/projects/quantiv#history/1");
    const chart = page.getByRole("img", { name: /Forecast error/ });
    const comparison = page.getByRole("status", { name: "Forecast comparison" });
    await expect(chart).toHaveAccessibleName(/1 day before earnings.*5\.17.*Historical move 5\.77/);
    await expect(comparison).toContainText("4,917 observations");
    await chart.tap();
    await expect(page).toHaveURL(/#history\/13$/);
    await expect(comparison).toContainText("5,245 observations");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
