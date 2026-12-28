import { expect, test } from "@playwright/test";
import { openProjectAnimation } from "./helpers/gallery";

for (const product of [{ kind: "amazon", name: "Amazon" }, { kind: "embers", name: "Embers" }] as const) {
  test(`${product.name} expands without restarting its animation or moving the page`, async ({ page }) => {
    await page.goto("/#work");
    const animation = await openProjectAnimation(page, product.kind);
    const host = page.locator(`[data-window="${product.kind}"]`);
    const scene = await animation.elementHandle();
    const horizon = animation.getByRole("spinbutton", { name: "New value for horizon_weeks" });
    if (product.kind === "amazon") await horizon.fill("21");
    else await animation.getByRole("group", { name: "Animation steps" }).getByRole("button").nth(1).click();
    async function expectSelection() {
      if (product.kind === "amazon") await expect(horizon).toHaveValue("21");
      else await expect(animation).toHaveAttribute("data-stage", "1");
    }
    const inline = (await host.boundingBox())!;
    const scrollY = await page.evaluate(() => window.scrollY);
    const expand = host.getByRole("button", { name: `Expand ${product.name} preview`, exact: true });

    for (const dismiss of ["escape", "green", "red", "backdrop"]) {
      await expand.click();
      const dialog = page.getByRole("dialog", { name: `${product.name} enlarged preview`, exact: true });
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate(node => node.matches(":modal"))).toBe(true);
      await expectSelection();
      await expect(animation).toHaveAttribute("data-running", "false");
      expect(await scene!.evaluate(node => node.isConnected)).toBe(true);
      expect((await host.boundingBox())!.height).toBeCloseTo(inline.height, 1);
      const enlarged = (await dialog.boundingBox())!;
      expect(enlarged.width).toBeGreaterThan(inline.width);
      expect(enlarged.x + enlarged.width / 2).toBeCloseTo(720, 0);
      expect(enlarged.y + enlarged.height / 2).toBeCloseTo(500, 0);
      expect(await dialog.evaluate(node => getComputedStyle(node, "::backdrop").backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
      await page.mouse.wheel(0, 120);
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate(node => !document.hasFocus() || node.contains(document.activeElement))).toBe(true);

      if (dismiss === "escape") await page.keyboard.press("Escape");
      else if (dismiss === "green") await dialog.getByRole("button", { name: `Restore ${product.name} preview`, exact: true }).click();
      else if (dismiss === "red") await dialog.getByRole("button", { name: `Close ${product.name} preview`, exact: true }).click();
      else await page.mouse.click(2, 2);
      await expect(page.getByRole("dialog", { name: `${product.name} enlarged preview`, exact: true })).toHaveCount(0);
      await expect(expand).toBeFocused();
      expect(await scene!.evaluate(node => node.isConnected)).toBe(true);
      await expectSelection();
      expect((await host.boundingBox())!.height).toBeCloseTo(inline.height, 1);
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    }
  });
}

test("animation windows have evenly spaced lights and fit compact and landscape screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#work");
  for (const viewport of [{ width: 320, height: 640 }, { width: 844, height: 390 }, { width: 1440, height: 1000 }]) {
    await page.setViewportSize(viewport);
    for (const product of [{ kind: "amazon", name: "Amazon" }, { kind: "embers", name: "Embers" }] as const) {
      const animation = await openProjectAnimation(page, product.kind);
      const host = page.locator(`[data-window="${product.kind}"]`);
      const centers = await host.locator(".product-browser-light").evaluateAll(nodes => nodes.map(node => {
        const bounds = node.getBoundingClientRect();
        return bounds.x + bounds.width / 2;
      }));
      expect(centers).toHaveLength(3);
      expect(centers[1] - centers[0]).toBeCloseTo(centers[2] - centers[1], 3);
      expect(await host.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await host.getByRole("button", { name: `Expand ${product.name} preview`, exact: true }).click();
      const dialog = page.getByRole("dialog", { name: `${product.name} enlarged preview`, exact: true });
      const bounds = (await dialog.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(8);
      expect(bounds.y).toBeGreaterThanOrEqual(8);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width - 8);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height - 8);
      expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await expect(animation).toHaveAttribute("data-running", "false");
      expect(await animation.evaluate(node => node.getAnimations({ subtree: true }).filter(item => item.playState === "running").length)).toBe(0);
      await dialog.getByRole("button", { name: `Restore ${product.name} preview`, exact: true }).click();
    }
  }
});

test("Creative Machines Lab uses the same window, expanding and restoring in place", async ({ page }) => {
  await page.goto("/#research");
  // The selected tab proves hydration; then let the deep-link scroll frame finish.
  await expect(page.getByRole("tab", { name: "Research", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const host = page.locator('[data-window="creative machines lab"]');
  await host.evaluate(node => node.scrollIntoView({ behavior: "instant", block: "center" }));
  const animation = host.locator(".animated-artwork");
  const scene = await animation.elementHandle();
  await animation.getByRole("group", { name: "Animation steps" }).getByRole("button", { name: "Signals", exact: true }).click();
  const inline = (await host.boundingBox())!;
  const scrollY = await page.evaluate(() => window.scrollY);
  const expand = host.getByRole("button", { name: "Expand Creative Machines Lab preview", exact: true });

  for (const dismiss of ["escape", "green", "red"]) {
    await expand.click();
    const dialog = page.getByRole("dialog", { name: "Creative Machines Lab enlarged preview", exact: true });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(node => node.matches(":modal"))).toBe(true);
    await expect(animation).toHaveAttribute("data-stage", "1");
    expect(await scene!.evaluate(node => node.isConnected)).toBe(true);
    const enlarged = (await dialog.boundingBox())!;
    expect(enlarged.width).toBeGreaterThan(inline.width);
    expect(enlarged.x + enlarged.width / 2).toBeCloseTo(720, 0);
    expect(enlarged.y).toBeGreaterThanOrEqual(8);
    expect(enlarged.y + enlarged.height).toBeLessThanOrEqual(992);
    // The enlarged detector retains its scene proportions and fits inside the dialog.
    expect(await dialog.evaluate(node => {
      const drawing = node.querySelector(".animated-artwork-scene")!.getBoundingClientRect();
      return { ratio: Math.round(drawing.width / drawing.height * 100) / 100, scrolls: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1 };
    })).toEqual({ ratio: 1.97, scrolls: false });

    if (dismiss === "escape") await page.keyboard.press("Escape");
    else if (dismiss === "green") await dialog.getByRole("button", { name: "Restore Creative Machines Lab preview", exact: true }).click();
    else await dialog.getByRole("button", { name: "Close Creative Machines Lab preview", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Creative Machines Lab enlarged preview", exact: true })).toHaveCount(0);
    await expect(expand).toBeFocused();
    expect(await scene!.evaluate(node => node.isConnected)).toBe(true);
    await expect(animation).toHaveAttribute("data-stage", "1");
    expect((await host.boundingBox())!.height).toBeCloseTo(inline.height, 1);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  }
});

test("published figures expand from their green light and close from their red light", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#research");
    await expect(page.getByRole("tab", { name: "Research", exact: true })).toHaveAttribute("aria-selected", "true");
    for (const kind of ["wasserstein", "aster", "gcinf"]) {
      const artwork = page.locator(`[data-artwork="${kind}"]`);
      const green = artwork.locator(".product-browser-light.is-green");
      await green.click();
      const dialog = page.getByRole("dialog", { name: /enlarged preview/ });
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate(node => node.matches(":modal"))).toBe(true);
      await expect(dialog.getByRole("link", { name: /Open the full-size/ }).first()).toBeVisible();
      await dialog.locator(".product-browser-light.is-red").click();
      await expect(dialog).toHaveCount(0);
      await expect(artwork.getByRole("button", { name: /Expand .* preview/ })).toBeFocused();
    }
  }
});

test("Embers automatically tracks the object, places it in inventory, and pauses offscreen", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto("/#work");
  const animation = await openProjectAnimation(page, "embers");
  const steps = animation.getByRole("group", { name: "Animation steps" });
  await steps.getByRole("button", { name: "Detect", exact: true }).click();
  await page.clock.pauseAt(60_000);
  const actor = await animation.locator('[data-flow-id="embers-gallery-track"]').elementHandle();
  await animation.getByRole("button", { name: "Play animation", exact: true }).click();
  await expect(animation).toHaveAttribute("data-running", "true");
  await page.clock.runFor(2200);
  await expect(animation).toHaveAttribute("data-stage", "1");
  const strips = animation.locator(".eflow-detection-view canvas");
  await expect(strips).toHaveCount(2);
  await expect(strips.first()).toHaveJSProperty("width", 1872);
  const previousStrip = await strips.first().elementHandle();
  await expect(animation.locator(".eflow-captured-image")).toHaveCSS("opacity", "1");
  await page.clock.runFor(3200);
  await expect(animation).toHaveAttribute("data-stage", "2");
  await expect(strips).toHaveCount(0);
  expect(await previousStrip!.evaluate(canvas => (canvas as HTMLCanvasElement).width)).toBe(0);
  await expect(animation.locator(".eflow-inventory-view")).toHaveCSS("opacity", "1");
  await expect(animation.locator(".eflow-saved-outline")).toHaveCSS("opacity", "0.8");
  await expect(animation.locator(".eflow-captured-image")).toHaveCSS("opacity", "0");
  const id = (await animation.locator(".eflow-id").boundingBox())!;
  const tile = (await animation.locator(".eflow-saved-outline").boundingBox())!;
  expect(id.x).toBeGreaterThanOrEqual(tile.x);
  expect(id.y).toBeGreaterThanOrEqual(tile.y);
  expect(id.x + id.width).toBeLessThanOrEqual(tile.x + tile.width + 1);
  expect(id.y + id.height).toBeLessThanOrEqual(tile.y + tile.height + 1);
  expect(await actor!.evaluate(node => node.isConnected)).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(animation).toHaveAttribute("data-running", "false");
  expect(await animation.evaluate(node => node.getAnimations({ subtree: true }).filter(item => item.playState === "running").length)).toBe(0);
});

test("enlarging a research window pauses the neighboring animation until dismissal", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.goto("/#research");
  const cml = page.locator('[data-artwork="cml"] .animated-artwork');
  const nearby = page.locator('[data-artwork="wasserstein"] .animated-artwork');
  await expect(cml).toHaveAttribute("data-running", "true");
  await expect(nearby).toHaveAttribute("data-running", "true");
  await page.getByRole("button", { name: "Expand Creative Machines Lab preview" }).click();
  await expect(cml).toHaveAttribute("data-running", "true");
  await expect(nearby).toHaveAttribute("data-running", "false");
  await page.keyboard.press("Escape");
  await expect(nearby).toHaveAttribute("data-running", "true");
});

test("touch targets extend beyond the small preview lights and playback icons", async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } });
  await page.goto("/#work");
  const quantiv = page.locator('[data-preview="quantiv"]');
  await expect(quantiv.locator("video")).toHaveAttribute("data-frame-ready", "true");
  const controls = quantiv.locator(".product-browser-controls button");
  expect((await controls.first().boundingBox())!.width).toBeGreaterThanOrEqual(44);
  const green = (await quantiv.locator(".product-browser-light.is-green").boundingBox())!;
  await page.touchscreen.tap(green.x + green.width / 2 + 19, green.y + green.height / 2);
  await expect(page.getByRole("dialog", { name: "Quantiv enlarged preview" })).toBeVisible();
  await page.close();
});
