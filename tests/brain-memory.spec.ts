import { expect, test } from "@playwright/test";

test.use({ deviceScaleFactor: 2, launchOptions: { args: ["--enable-low-end-device-mode"] } });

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
    const { rainSources } = window as unknown as { rainSources: Set<HTMLImageElement> };
    return Array.from(rainSources, source => source.naturalWidth * source.naturalHeight * 4);
  });
  expect(sizes).toHaveLength(1);
  expect(sizes[0]).toBeGreaterThan(0);
  expect(sizes[0]).toBeLessThan(16 * 1024 * 1024);
});
