import { expect, test } from "@playwright/test";
import { openProjectAnimation } from "./helpers/gallery";

test("Embers loads and plays when offscreen and visible observations arrive together", async ({ page }) => {
  await page.addInitScript(() => {
    // Deliver the browser's first two visibility changes in a single callback.
    window.IntersectionObserver = class extends IntersectionObserver {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        const pending: IntersectionObserverEntry[] = [];
        super((entries, observer) => {
          if (!entries[0].target.closest('[data-artwork="embers"]')) return callback(entries, observer);
          pending.push(...entries);
          if (pending.some(entry => entry.isIntersecting)) callback(pending.splice(0), observer);
        }, options);
      }
    };
  });
  await page.goto("/");
  await page.locator("#work[data-prepared]").waitFor();
  const embers = await openProjectAnimation(page, "embers");
  await expect(embers).toHaveAttribute("data-running", "true");
  await expect(embers.locator('defs image[href^="/media/embers-0.webp?v="]')).toBeAttached();
});

test("offscreen videos stay out of the initial load and hidden animations stay paused", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  const mediaRequests: string[] = [];
  page.on("request", request => {
    if (/\/(?:quantiv|fdre)-preview\.mp4/.test(request.url())) mediaRequests.push(request.url());
  });
  await page.goto("/");
  // Waiting for idle includes hydration and the first observer delivery.
  await page.waitForLoadState("networkidle");
  for (const kind of ["embers", "cml", "speed", "cvrp"]) {
    await expect(page.locator(`[data-artwork="${kind}"] .animated-artwork`)).toHaveAttribute("data-running", "false");
  }
  expect(mediaRequests).toEqual([]);

  const quantiv = page.locator('[data-artwork="quantiv"]');
  await quantiv.evaluate(node => {
    const rect = node.getBoundingClientRect();
    window.scrollBy({ top: rect.top - innerHeight + rect.height * .1, behavior: "instant" });
  });
  await expect.poll(() => mediaRequests.some(url => url.includes("quantiv-preview.mp4"))).toBe(true);
  const video = quantiv.locator("video");
  await expect(video).toHaveJSProperty("paused", true);
  await quantiv.scrollIntoViewIfNeeded();
  await expect(video).toHaveJSProperty("paused", false);
  await expect(page.locator('[data-artwork="cml"] .animated-artwork')).toHaveAttribute("data-running", "false");
  await expect(page.locator('[data-artwork="cvrp"] .animated-artwork')).toHaveAttribute("data-running", "false");

  await page.getByRole("tab", { name: "Research", exact: true }).click();
  const cml = page.locator('[data-artwork="cml"]');
  await cml.scrollIntoViewIfNeeded();
  await expect(cml.locator(".animated-artwork")).toBeVisible();
  await expect(video).toHaveJSProperty("paused", true);
});

test("a research step pauses across tab changes and resumes from the same progress", async ({ page }) => {
  await page.goto("/#research");
  const scene = page.locator('[data-artwork="cml"] .animated-artwork');
  const bar = scene.locator(".animated-artwork-step-progress");
  const progress = () => bar.evaluate((node: HTMLElement) => {
    // A panel outside layout has no computed transform. The animation saves
    // its exact progress inline before cancelling the Web Animation.
    const transform = node.getClientRects().length ? getComputedStyle(node).transform : node.style.transform;
    return new DOMMatrixReadOnly(transform).a;
  });
  await expect(scene).toHaveAttribute("data-running", "true");
  await expect.poll(progress).toBeGreaterThan(.05);
  await expect(page.locator('[data-artwork="quantiv"] video')).toHaveJSProperty("preload", "none");
  await page.getByRole("tab", { name: "Awards" }).click();
  await expect(scene).toHaveAttribute("data-running", "false");
  await expect.poll(() => bar.evaluate(node => node.getAnimations().length)).toBe(0);
  const paused = await progress();
  expect(paused).toBeGreaterThan(.05);
  await page.getByRole("tab", { name: "Work", exact: true }).click();
  expect(await progress()).toBeCloseTo(paused);
  await page.getByRole("tab", { name: "Research" }).click();
  await expect(scene).toHaveAttribute("data-running", "true");
  await expect.poll(progress).toBeGreaterThan(paused);
});

test("the volatility curve completes in 1.9 seconds of visible motion across a tab switch", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/");
  const scene = page.locator('[data-artwork="wasserstein"] .animated-artwork');
  const ratio = scene.locator("output");
  await page.waitForLoadState("networkidle");
  await page.clock.pauseAt(new Date("2026-01-01T12:05:00Z"));
  await page.getByRole("tab", { name: "Research" }).click();
  await scene.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(scene).toHaveAttribute("data-running", "true");
  await page.clock.fastForward(4900);
  await expect(scene).toHaveAttribute("data-stage", "1");
  await expect(ratio).toHaveText("2.00×");
  await page.clock.fastForward(400);
  await page.clock.runFor(950);
  await page.getByRole("tab", { name: "Awards" }).click();
  await expect(scene).toHaveAttribute("data-running", "false");
  const halfway = await ratio.textContent();
  expect(parseFloat(halfway!)).toBeCloseTo(1.5, 0);
  await page.clock.fastForward(4000);
  await expect(ratio).toHaveText(halfway!);
  await page.getByRole("tab", { name: "Research" }).click();
  await expect(scene).toHaveAttribute("data-running", "true");
  await page.clock.runFor(1050);
  await expect(ratio).toHaveText("1.00×");
});

for (const width of [320, 390, 1440]) {
  test(`artwork dimensions stay stable when scrolling at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    for (const kind of ["amazon", "quantiv", "fdre", "embers"]) {
      const slot = page.locator(`[data-artwork="${kind}"]`);
      const before = (await slot.boundingBox())!;
      await slot.scrollIntoViewIfNeeded();
      await expect(slot.locator(".animated-artwork, .amazon-artifact, .product-browser-preview")).toBeVisible();
      const after = (await slot.boundingBox())!;
      expect(Math.abs(after.height - before.height)).toBeLessThan(1);
      expect(Math.abs(after.width - before.width)).toBeLessThan(1);
    }
    await page.getByRole("tab", { name: "Awards", exact: true }).click();
    for (const kind of ["speed", "cvrp"]) {
      const slot = page.locator(`[data-artwork="${kind}"]`);
      const before = (await slot.boundingBox())!;
      await slot.scrollIntoViewIfNeeded();
      await expect(slot.locator(".animated-artwork")).toBeVisible();
      const after = (await slot.boundingBox())!;
      expect(Math.abs(after.height - before.height)).toBeLessThan(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("a reached animation retains its node and manual choices when switching categories", async ({ page }) => {
  await page.goto("/");
  const animation = await openProjectAnimation(page, "amazon");
  const horizon = animation.getByRole("spinbutton", { name: "New value for horizon_weeks" });
  await horizon.fill("21");
  const original = (await animation.elementHandle())!;
  await page.getByRole("tab", { name: "Research", exact: true }).click();
  await expect(animation).toBeHidden();
  await expect(animation).toHaveAttribute("data-running", "false");
  await page.getByRole("tab", { name: "Work", exact: true }).click();
  await expect(animation).toHaveAttribute("data-phase", "draft");
  await expect(horizon).toHaveValue("21");
  expect(await original.evaluate(node => node.isConnected)).toBe(true);
});
