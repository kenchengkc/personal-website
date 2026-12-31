import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

// Sample the rendered box so this catches a gap caused by either the layout
// or the artwork itself. Inset horizontally to exclude the rounded corners.
async function countRainAtBottom(page: Page, frame: Locator) {
  const box = (await frame.boundingBox())!;
  const strip = await page.screenshot({
    scale: "css",
    clip: {
      x: Math.ceil(box.x + box.width * 0.1),
      y: Math.floor(box.y + box.height) - 6,
      width: Math.floor(box.width * 0.8),
      height: 5,
    },
  });
  // Firefox can stall image.decode() in a page with scripting disabled.
  const green = await sharp(strip).extractChannel("green").raw().toBuffer();
  // Even the muted teal digits are lighter than the navy background (G = 32).
  return green.filter(value => value > 65).length;
}

test("mobile shows rain without external artwork and respects reduced motion", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await page.route("**/images/brain/**", route => route.abort());
  try {
    await page.goto("/");
    const frame = page.locator(".hero-binary-art");
    await expect(page.locator("h1")).toBeVisible();
    await expect.poll(() => countRainAtBottom(page, frame)).toBeGreaterThan(5);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(frame).toHaveCSS("background-image", "none");
  } finally {
    await page.close();
  }
});

for (const width of [1440, 390]) {
  test(`the poster and moving rain reach the bottom of the frame at ${width}px`, async ({ page }) => {
    // Keep the rain phase active while the browser captures both images.
    await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));
    await page.setViewportSize({ width, height: 1600 });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/atlas-*x.webp*", async route => {
      await gate;
      await route.continue();
    });
    try {
      await page.goto("/");
      const frame = page.locator(".hero-binary-art");
      const poster = frame.locator(".hero-brain-poster");
      await poster.evaluate((img: HTMLImageElement) => img.decode());
      await expect(poster).toBeVisible();
      expect(await countRainAtBottom(page, frame), "static rain poster").toBeGreaterThan(5);
      release();
      await page.clock.runFor(100);
      await expect(frame).toHaveAttribute("data-ready", "true");
      await page.clock.runFor(100);
      await expect(poster).toBeHidden();
      await expect.poll(() => countRainAtBottom(page, frame), { message: "moving rain" }).toBeGreaterThan(5);
      await expect(frame).toHaveAttribute("data-phase", "raining");
    } finally {
      release();
    }
  });
}
