import { expect, test } from "@playwright/test";

const projects = ["MLflow", "Quantiv", "Aster"];

test("each study opens directly from the preview while the project notes stay closed", async ({ page }) => {
  await page.goto("/#work");
  for (const name of projects) {
    const slug = name.toLowerCase();
    if (slug === "aster") await page.getByRole("tab", { name: "Research" }).click();
    const project = page.locator(`[data-project="${slug}"]`);
    const link = project.getByRole("link", { name: `Interactive study for ${name}` });
    const notesLink = project.locator(`details a[href="/projects/${slug}"]`);
    await expect(notesLink).toBeHidden();
    await expect(link).toBeVisible();
    const popup = page.waitForEvent("popup");
    await link.click();
    const study = await popup;
    await expect(study).toHaveURL(`/projects/${slug}`);
    await expect(study.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(study.locator(".scroll-ruler")).toBeHidden();
    await study.close();
    await expect(notesLink).toBeHidden();
    await project.locator("summary").click();
    await expect(notesLink).toBeVisible();
    await project.locator("summary").click();
  }
});

test("study links fit beside the window controls on phones and remain available when enlarged", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#work");
  for (const name of projects) {
    if (name === "Aster") await page.getByRole("tab", { name: "Research" }).click();
    const slug = name.toLowerCase();
    const preview = page.locator(`[data-artwork="${slug}"]`);
    const expand = preview.getByRole("button", { name: `Expand ${name} preview` });
    const dialog = page.getByRole("dialog", { name: `${name} enlarged preview` });
    for (const frame of [preview, dialog]) {
      if (frame === dialog) await expand.click();
      const bar = frame.locator(".product-browser-titlebar");
      const link = bar.getByRole("link", { name: `Interactive study for ${name}` });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", `/projects/${slug}`);
      expect(await bar.evaluate(node => {
        const [lights, title, study] = [...node.children];
        const bounds = title.getBoundingClientRect();
        return lights.getBoundingClientRect().right <= bounds.left + 1 &&
          bounds.right <= study.getBoundingClientRect().left + 1 &&
          title.scrollWidth <= title.clientWidth + 1 && node.scrollWidth <= node.clientWidth + 1;
      })).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(expand).toBeFocused();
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
