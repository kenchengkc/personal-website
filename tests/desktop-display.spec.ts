import { expect, test } from "@playwright/test";
import { openDuringRain } from "./helpers/brain";

const viewport = { width: 1100, height: 900 };
test.use({ viewport, deviceScaleFactor: 1 });

test("moving between displays updates the canvas and a saved frame without a window resize", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Changing density in the same window requires the Chromium DevTools protocol.");
  const session = await page.context().newCDPSession(page);
  const move = (deviceScaleFactor: number) => session.send("Emulation.setDeviceMetricsOverride",
    { ...viewport, deviceScaleFactor, mobile: false });
  const finishLoad = await openDuringRain(page);
  const hero = page.locator(".hero-binary-art");
  const canvas = hero.locator("canvas");
  await expect(hero).toHaveAttribute("data-ready", "true");
  const { width, height } = await canvas.evaluate(node => node.getBoundingClientRect().toJSON());

  // The fractional density uses the same 2x sheet, with a different backing size.
  for (const density of [2, 1.5, 1, 2]) {
    await move(density);
    await expect(hero).toHaveAttribute("data-atlas-scale", density > 1 ? "2" : "1");
    await expect(canvas).toHaveJSProperty("width", Math.round(width * density));
    await expect(canvas).toHaveJSProperty("height", Math.round(height * density));
    await expect(hero).toHaveAttribute("data-phase", "raining");
  }

  // Leave the canvas just above the viewport with its Retina snapshot loaded.
  finishLoad();
  await hero.evaluate(node => scrollBy({ top: node.getBoundingClientRect().bottom + 16, behavior: "instant" }));
  await expect(canvas).toHaveCSS("background-image", /^url\("blob:/);
  await move(1);
  await expect(canvas).toHaveJSProperty("width", 0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-atlas-scale", "1");
  await expect(canvas).toHaveJSProperty("width", Math.round(width));
  await expect(canvas).toHaveCSS("background-image", "none");
  await expect(hero).toHaveAttribute("data-phase", "complete");
});

test("height-only window changes leave the settled artwork untouched", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".hero-binary-art");
  const canvas = hero.locator("canvas");
  await expect(hero).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => scrollBy({ top: 1, behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-phase", "complete", { timeout: 10000 });
  await canvas.evaluate((node: HTMLCanvasElement) => {
    const context = node.getContext("2d")!;
    const clear = context.clearRect.bind(context);
    context.clearRect = (...args) => {
      node.dataset.repaints = String(Number(node.dataset.repaints ?? 0) + 1);
      clear(...args);
    };
  });
  await page.setViewportSize({ ...viewport, height: 820 });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(canvas).not.toHaveAttribute("data-repaints");
  // A real change in artwork width should still produce a new frame.
  await page.setViewportSize({ width: 1060, height: 820 });
  await expect(canvas).toHaveAttribute("data-repaints", "1");
});

test("the full calendar and introduction fit together from laptop to wide desktop", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const work = page.locator("#portfolio-work");
  await expect(page.locator(".portfolio-gallery")).toHaveAttribute("data-prepared", "");
  for (const [width, height] of [[1160, 765], [1280, 720], [1440, 900], [1728, 1117], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const title = box(".hero h1");
      const art = box(".hero-binary-art");
      return {
        lines: title.height / parseFloat(getComputedStyle(document.querySelector(".hero h1")!).lineHeight),
        gutter: title.left - box(".scroll-ruler").right,
        gap: art.left - box(".hero-links").right,
        aligned: title.right - art.right,
        lastDay: box('[data-range="year"] .github-weeks svg').bottom,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(layout.lines).toBeCloseTo(1, 1);
    expect(layout.gutter).toBeGreaterThan(0);
    expect(layout.gutter).toBeLessThan(80);
    expect(layout.gap).toBeGreaterThan(0);
    expect(Math.abs(layout.aligned)).toBeLessThan(1);
    expect(layout.lastDay).toBeLessThanOrEqual(height);
    expect(layout.overflow).toBe(0);
  }
  // The visible preview should sharpen without starting the recording.
  const preview = work.locator('[data-preview="quantiv"]');
  await expect(preview).toBeInViewport({ ratio: 1 });
  await expect(preview.locator(".product-browser-poster")).toHaveAttribute("src", /quantiv-preview-poster/);
  await expect(preview.locator("video")).not.toHaveAttribute("src");
  await page.locator("#work").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(preview.locator("video")).toHaveAttribute("data-frame-ready", "true");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(preview.locator("video")).not.toHaveAttribute("src");
});

test("large touch tablets keep the full-width illustration", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 1024 }, hasTouch: true, deviceScaleFactor: 2 });
  try {
    await page.goto("/");
    const art = page.locator(".hero-binary-art");
    await expect(art).toHaveAttribute("data-atlas-scale", "2");
    const links = (await page.locator(".hero-links").boundingBox())!;
    const frame = (await art.boundingBox())!;
    expect(frame.y).toBeGreaterThan(links.y + links.height);
    expect(frame.width).toBeGreaterThan(900);
  } finally {
    await page.close();
  }
});
