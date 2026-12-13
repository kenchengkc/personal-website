import { expect, test } from "@playwright/test";
import { openProjectAnimation } from "./helpers/gallery";

for (const width of [320, 1440]) {
  test(`CML reverses the evidence, traces replies, and tests review cutoffs at ${width}px`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: width === 320 ? "reduce" : "no-preference" });
    await page.goto("/#research");
    const artwork = page.locator('[data-artwork="cml"] .animated-artwork');
    const steps = artwork.getByRole("group", { name: "Animation steps" });
    const csv = artwork.getByRole("button", { name: /replies\.csv/i });
    const notebook = artwork.getByRole("button", { name: /probe\.ipynb/i });
    const reply = artwork.getByRole("combobox", { name: "Example reply" });
    const cutoff = artwork.getByRole("slider", { name: "Review cutoff" });
    const run = artwork.getByRole("button", { name: "Run cell" });
    const count = artwork.getByLabel("Cell execution count");

    await expect(steps.getByRole("button")).toHaveText(["Fact swap", "Signals", "Score"]);
    await steps.getByRole("button", { name: "Score", exact: true }).press("Enter");
    await csv.click();
    await expect(notebook).toBeVisible();
    await notebook.click();
    await expect(run).toBeVisible();

    for (const id of ["A", "B"]) {
      await csv.click();
      await artwork.getByRole("button", { name: `Trace reply ${id}` }).click();
      await expect(artwork).toHaveAttribute("data-stage", "2");
      await expect(reply).toHaveValue(id);
      const previous = Number((await count.innerText()).match(/\d+/)?.[0]);
      await run.click();
      await expect(count).toHaveText(`[${previous + 1}]:`);
      const score = artwork.getByRole("img", { name: new RegExp(`Probe score distribution for reply ${id}`, "i") });
      await expect(score).toHaveAccessibleName(id === "A" ? /10\.5, below.*cutoff of 20/i : /28\.5, above.*cutoff of 20/i);
    }

    const score = artwork.getByRole("img", { name: /Probe score distribution for reply B/i });
    await cutoff.press("End");
    await expect(score).toHaveAccessibleName(/28\.5, below.*cutoff of 35/i);
    await cutoff.press("Home");
    await expect(score).toHaveAccessibleName(/28\.5, above.*cutoff of 5/i);

    await steps.getByRole("button", { name: "Signals", exact: true }).click();
    await expect(artwork.getByRole("img", { name: /Token activation heatmap for reply B/i })).toBeVisible();
    await reply.selectOption("A");
    await expect(artwork.getByRole("img", { name: /Token activation heatmap for reply A/i })).toBeVisible();

    await steps.getByRole("button", { name: "Fact swap", exact: true }).click();
    const comparison = artwork.getByRole("group", { name: "Paired replies" });
    await artwork.getByRole("button", { name: "Excluded", exact: true }).click();
    await expect(comparison).toContainText("excludes");
    await expect(comparison).toContainText("covers");
    await expect(comparison.getByRole("img", { name: /Reply B.*28\.5.*contradicts/i })).toBeVisible();
    await artwork.getByRole("button", { name: "Covered", exact: true }).click();
    await expect(comparison.getByRole("img", { name: /Reply A.*27.*contradicts/i })).toBeVisible();
    await expect(comparison.getByRole("img", { name: /Reply B.*12.*matches/i })).toBeVisible();
    await csv.click();
    await expect(artwork.getByRole("row", { name: /Trace reply A/ })).toContainText("Misleading");
    await artwork.getByRole("button", { name: "Trace reply A" }).click();
    await expect(artwork.getByRole("img", { name: /Probe score distribution for reply A/i })).toHaveAccessibleName(/Score 27,/);
    expect(await artwork.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    await page.getByRole("button", { name: "Expand Creative Machines Lab preview" }).click();
    const dialog = page.getByRole("dialog", { name: "Creative Machines Lab enlarged preview" });
    expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    expect(pageErrors).toEqual([]);
  });
}

test("Embers has one animation whose keyboard-selected step stays in place", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".project-walkthrough")).toHaveCount(0);
  const animation = await openProjectAnimation(page, "embers");
  await expect(animation).toHaveCount(1);
  const height = (await animation.boundingBox())!.height;
  const steps = animation.getByRole("group", { name: "Animation steps" }).getByRole("button");
  const count = await steps.count();
  for (const index of [count - 1, 0, 1]) {
    await steps.nth(index).focus();
    await steps.nth(index).press("Enter");
    await expect(steps.nth(index)).toHaveAttribute("aria-pressed", "true");
    await expect(animation).toHaveAttribute("data-stage", String(index));
    await expect(animation).toHaveAttribute("data-running", "false");
    await expect(animation.locator(":scope > .animated-artwork-scene")).toBeVisible();
    await expect(animation.locator(".animated-artwork-footer > p")).not.toHaveText("");
    expect((await animation.boundingBox())!.height).toBeCloseTo(height, 2);
  }
  // Manual inspection must outlast a normal automatic step.
  await page.waitForTimeout(4100);
  await expect(animation).toHaveAttribute("data-stage", "1");
});

test("Embers remains usable without motion or overflow on compact screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const animation = await openProjectAnimation(page, "embers");
    await expect(animation).toHaveAttribute("data-running", "false");
    await expect(animation.getByRole("button", { name: /^(Pause|Play) animation$/ })).toHaveCount(0);
    const steps = animation.getByRole("group", { name: "Animation steps" }).getByRole("button");
    for (let index = 0; index < await steps.count(); index++) {
      await steps.nth(index).click();
      await expect.poll(() => animation.evaluate(node => ({
        clippedVertically: node.scrollHeight > node.clientHeight + 1,
        clippedHorizontally: node.scrollWidth > node.clientWidth + 1,
        pageOverflow: document.documentElement.scrollWidth > innerWidth,
        running: node.getAnimations({ subtree: true }).filter(item => item.playState === "running").length,
      }))).toEqual({ clippedVertically: false, clippedHorizontally: false, pageOverflow: false, running: 0 });
    }
  }
});

test("Embers carries one tracked object into its actual inventory within the same window", async ({ page }) => {
  await page.goto("/");
  const animation = await openProjectAnimation(page, "embers");
  const steps = animation.getByRole("group", { name: "Animation steps" });
  await expect(animation.getByRole("group", { name: "Product views", exact: true })).toHaveCount(0);
  const actor = await animation.locator('[data-flow-id="embers-gallery-track"]').elementHandle();
  const images = await animation.locator("image").elementHandles();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await animation.scrollIntoViewIfNeeded();
    const height = (await animation.boundingBox())!.height;
    await steps.getByRole("button", { name: "Detect", exact: true }).click();
    await expect(animation.locator(".eflow-detection-view")).toHaveCSS("opacity", "1");
    await expect(animation.locator(".eflow-inventory-view")).toHaveCSS("opacity", "0");
    const detected = await actor!.evaluate(node => node.getBoundingClientRect().toJSON());
    await steps.getByRole("button", { name: "Track", exact: true }).click();
    await expect(animation).toHaveAttribute("data-stage", "1");
    await steps.getByRole("button", { name: "Save", exact: true }).click();
    await expect(animation.locator(".eflow-inventory-view")).toHaveCSS("opacity", "1");
    await expect(animation.locator(".eflow-detection-view")).toHaveCSS("opacity", "0");
    const saved = await actor!.evaluate(node => node.getBoundingClientRect().toJSON());
    expect(Math.abs(saved.x - detected.x) + Math.abs(saved.y - detected.y)).toBeGreaterThan(5);
    expect((await animation.boundingBox())!.height).toBeCloseTo(height, 2);
  }
  expect(await actor!.evaluate(node => node.isConnected)).toBe(true);
  for (const image of images) expect(await image.evaluate(node => node.isConnected)).toBe(true);
});
