import { expect, test } from "@playwright/test";

test("the three studies open from expanded notes without replacing the gallery", async ({ page }) => {
  await page.goto("/#work");
  for (const slug of ["mlflow", "quantiv", "aster"]) {
    if (slug === "aster") await page.getByRole("tab", { name: "Research" }).click();
    const project = page.locator(`[data-project="${slug}"]`);
    const link = project.locator(`a[href="/projects/${slug}"]`);
    await expect(link).toBeHidden();
    await project.locator("summary").click();
    await expect(link).toBeVisible();
    const popup = page.waitForEvent("popup");
    await link.click();
    const study = await popup;
    await expect(study).toHaveURL(`/projects/${slug}`);
    await expect(study.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(study.locator(".scroll-ruler")).toBeHidden();
    await study.close();
    await expect(link).toBeVisible();
  }
});

test("the study link includes the current comparison and navigation returns to the right category", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/projects/mlflow#fresh");
  await page.getByRole("link", { name: "Aster" }).click();
  await page.getByRole("button", { name: "Small", exact: true }).click();
  await page.getByRole("button", { name: "Kernel launches" }).click();
  await page.getByRole("button", { name: "Copy study link" }).click();
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/\/projects\/aster#small\/kernels$/);
  await page.getByRole("link", { name: "Back to research" }).click();
  await expect(page.getByRole("tab", { name: "Research" })).toHaveAttribute("aria-selected", "true");
});

test("copying without clipboard access selects a link to the current view", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto("/projects/quantiv#history/8");
  await page.getByRole("button", { name: "Copy study link" }).click();
  const link = page.getByRole("textbox", { name: "Select and copy this link" });
  await expect(link).toHaveValue(page.url());
  await expect(link).toBeFocused();
});
