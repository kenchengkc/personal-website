import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 2, launchOptions: { args: ["--enable-low-end-device-mode"] } });

test("a quick return redraws the finished frame and cancels a late snapshot", async ({ page }) => {
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, ...options) {
      if (!this.classList.contains("hero-brain-canvas")) return encode.call(this, callback, ...options);
      encode.call(this, blob => {
        Object.assign(window, { releaseFrame: () => callback(blob) });
      }, ...options);
    };
  });
  await page.goto("/");
  const hero = page.locator(".hero-binary-art");
  await expect(hero).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => scrollTo({ top: 1, behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-phase", "complete");
  const canvas = hero.locator("canvas");
  const before = await canvas.evaluateHandle((node: HTMLCanvasElement) => node.toDataURL());
  await page.locator("#work").evaluate(node => node.scrollIntoView({ behavior: "instant" }));
  await expect(canvas).toHaveJSProperty("width", 0);
  await page.waitForFunction(() => "releaseFrame" in window);
  const restored = await canvas.evaluate(async (node: HTMLCanvasElement, pixels) => {
    scrollTo({ top: 0, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    return node.toDataURL() === pixels;
  }, before);
  expect(restored).toBe(true);
  await before.dispose();
  await page.evaluate(() => (window as unknown as { releaseFrame: () => void }).releaseFrame());
  await expect(canvas).toHaveCSS("background-image", "none");
});

test("returning to a saved brain preserves every pixel without reopening the drawing surface", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 1500 });
  await page.goto("/");
  const hero = page.locator(".hero-binary-art");
  const canvas = hero.locator("canvas");
  await expect(hero).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => scrollTo({ top: 1, behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-phase", "complete");
  const before = await hero.screenshot();
  for (let visit = 0; visit < 2; visit++) {
    await page.locator("#work").evaluate(node => node.scrollIntoView({ behavior: "instant" }));
    await expect(canvas).toHaveJSProperty("width", 0);
    await expect(canvas).toHaveCSS("background-image", "none");
    // Approach the hero without exposing it. Only now should the PNG decode.
    await hero.evaluate(node => scrollBy({ top: node.getBoundingClientRect().bottom + 16, behavior: "instant" }));
    await expect(canvas).toHaveCSS("background-image", /^url\("blob:/);
    await page.evaluate(() => scrollTo({ top: 1, behavior: "instant" }));
    expect((await hero.screenshot()).equals(before)).toBe(true);
    await expect(canvas).toHaveJSProperty("width", 0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(canvas).toHaveCSS("background-image", "none");
  await expect(canvas).toHaveJSProperty("width", 700);
});

test("small screens can restore the brain without allocating a snapshot", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hero = page.locator(".hero-binary-art");
  const canvas = hero.locator("canvas");
  await expect(hero).toHaveAttribute("data-atlas-scale", "1");
  await canvas.evaluate((node: HTMLCanvasElement) => {
    node.toBlob = () => { node.dataset.encoded = "true"; };
  });
  await page.locator("#work").evaluate(node => node.scrollIntoView({ behavior: "instant" }));
  await expect(canvas).toHaveJSProperty("width", 0);
  await expect(canvas).not.toHaveAttribute("data-encoded");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-phase", "complete");
  await expect(canvas).toHaveJSProperty("width", 700);
});

test("a resize that finishes offscreen replaces the previous saved frame on return", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/atlas-1x.webp", async route => {
    await gate;
    await route.continue();
  });
  const hero = page.locator(".hero-binary-art");
  const canvas = hero.locator("canvas");
  const leave = () => hero.evaluate(node => scrollBy({ top: node.getBoundingClientRect().bottom + 100, behavior: "instant" }));
  const approach = () => hero.evaluate(node => scrollBy({ top: node.getBoundingClientRect().bottom + 16, behavior: "instant" }));
  try {
    await page.goto("/");
    await expect(hero).toHaveAttribute("data-ready", "true");
    await leave();
    await expect(canvas).toHaveJSProperty("width", 0);
    await approach();
    await expect(canvas).toHaveCSS("background-image", /^url\("blob:/);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const requested = page.waitForRequest("**/atlas-1x.webp");
    await page.setViewportSize({ width: 390, height: 844 });
    await requested;
    await leave();
    await expect(canvas).toHaveCSS("background-image", "none");
    release();
    await expect(hero).toHaveAttribute("data-atlas-scale", "1");
    await approach();
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(canvas).toHaveJSProperty("width", 700);
    await expect(canvas).toHaveCSS("background-image", "none");
  } finally {
    release();
  }
});

test("Retina rain starts from one sheet under 16 MiB without per-strand copies", async ({ page }) => {
  await page.addInitScript(() => {
    const sources = new Set<CanvasImageSource>();
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, ...coords: number[]) {
      if (this.canvas.classList.contains("hero-brain-canvas")) sources.add(image);
      return Reflect.apply(draw, this, [image, ...coords]);
    };
    Object.assign(window, { rainSources: sources });
  });
  await page.goto("/");
  const artwork = page.locator(".hero-binary-art");
  await expect(artwork).toHaveAttribute("data-ready", "true");
  await expect(artwork).toHaveAttribute("data-atlas-scale", "2");
  const sizes = await page.evaluate(() => {
    const { rainSources } = window as unknown as { rainSources: Set<ImageBitmap> };
    return Array.from(rainSources, source => source.width * source.height * 4);
  });
  expect(sizes).toHaveLength(1);
  expect(sizes[0]).toBeGreaterThan(0);
  expect(sizes[0]).toBeLessThan(16 * 1024 * 1024);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(artwork).toHaveAttribute("data-atlas-scale", "1");
  const widths = await page.evaluate(() => {
    const { rainSources } = window as unknown as { rainSources: Set<ImageBitmap> };
    return Array.from(rainSources, source => source.width);
  });
  expect(widths).toHaveLength(2);
  expect(widths[0]).toBe(0);
  expect(widths[1]).toBeGreaterThan(0);
});
