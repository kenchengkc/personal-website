import { expect, test } from "@playwright/test";

test("Aster compares workflow times and profiler counts for both workload sizes", async ({ page }) => {
  await page.goto("/projects/aster");
  const small = page.getByRole("region", { name: "Small workload" });
  const large = page.getByRole("region", { name: "Large workload" });
  await expect(small).toContainText(/0\.742 s.*0\.923 s/);
  await expect(large).toContainText(/8\.865 s.*3\.604 s/);
  await large.getByRole("link", { name: /^Inspect run/ }).click();
  await expect(page).toHaveURL(/#large$/);
  const values = page.locator("figure dl dd:not([aria-hidden])");
  await expect(values).toHaveText(["16.720 s", "8.865 s", "5.264 s", "3.604 s"]);
  await expect(page.getByRole("heading", { name: /GPU wins/ })).toBeVisible();

  await page.getByRole("button", { name: "Small", exact: true }).click();
  await expect(values).toHaveText(["1.032 s", "0.742 s", "4.625 s", "0.923 s"]);
  await expect(page.getByRole("heading", { name: /CPU workers finish first/ })).toBeVisible();

  await page.getByRole("button", { name: "Kernel launches" }).click();
  await expect(page).toHaveURL(/#small\/kernels$/);
  await expect(values).toHaveText(["10,985", "361"]);
  await expect(page.getByRole("heading", { name: /96.7% fewer kernel launches/ })).toBeVisible();

  await page.getByRole("button", { name: "Larger" }).click();
  await expect(values).toHaveText(["11,126", "5,174"]);
  await expect(page.getByRole("heading", { name: /53.5% fewer kernel launches/ })).toBeVisible();
  await expect(page).toHaveURL(/#kernels$/);

  await page.getByRole("link", { name: "Compare both cases" }).click();
  await page.getByRole("button", { name: "GPU launches" }).click();
  await expect(small).toContainText(/10,985.*361/);
  await expect(large).toContainText(/11,126.*5,174/);
  await small.getByRole("link", { name: /^Inspect run/ }).click();
  await expect(page).toHaveURL(/#small\/kernels$/);
  await expect(values).toHaveText(["10,985", "361"]);
});

test("a shared Aster profile reopens the same settings on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects/aster#small/kernels");
  await expect(page.getByRole("button", { name: "Small", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Kernel launches" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("figure")).toContainText("128 training paths · 2,048 evaluation paths");

  await page.getByRole("button", { name: "Workflow time" }).press("Enter");
  await expect(page).toHaveURL(/#small$/);
  await expect(page.locator("figure")).toContainText("0.742 s");
  expect(await page.locator("figure").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
