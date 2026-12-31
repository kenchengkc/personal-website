import { expect, test } from "@playwright/test";
import { openDuringRain } from "./helpers/brain";

declare global {
  interface Window {
    brainDraws: { total: number; peak: number };
  }
}

test("a below-fold brain waits for its first visible frame", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1440, height: 400 });
  await page.goto("/");
  const artwork = page.locator(".hero-binary-art");
  await expect(artwork).toHaveAttribute("data-ready", "true");
  await expect(artwork).toHaveAttribute("data-phase", "raining");
  expect(await artwork.evaluate(element => element.getBoundingClientRect().top >= innerHeight)).toBe(true);
  await page.clock.fastForward(2000);
  await expect(artwork).toHaveAttribute("data-phase", "raining");
  await artwork.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(artwork).toHaveAttribute("data-phase", "assembling");
  await expect(artwork).toHaveAttribute("data-phase", "complete", { timeout: 5000 });
});

test("scrolling during a slow page load does not cut the rain short", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1800 });
  const release = await openDuringRain(page);
  const artwork = page.locator(".hero-binary-art");
  await expect(artwork).toHaveAttribute("data-ready", "true");
  const canvas = page.locator(".hero-brain-canvas");
  const firstFrame = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await expect.poll(async () => (await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())) !== firstFrame).toBe(true);
  await page.evaluate(() => scrollBy({ top: 1, behavior: "instant" }));
  expect(await page.evaluate(() => scrollY)).toBe(1);
  await page.waitForTimeout(1100);
  expect(await page.evaluate(() => document.readyState)).toBe("interactive");
  await expect(artwork).toHaveAttribute("data-phase", "raining");
  release();
  await page.waitForLoadState("load");
  await expect(artwork).toHaveAttribute("data-phase", "assembling");
});

test("the rain flows into assembly one second after load without a scroll", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const artwork = page.locator(".hero-binary-art");
    await expect(artwork).toHaveAttribute("data-ready", "true");
    const { advanced, delay } = await artwork.locator("canvas").evaluate(async (canvas: HTMLCanvasElement) => {
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
      const context = canvas.getContext("2d")!;
      const row = () => context.getImageData(0, Math.floor(canvas.height / 2), canvas.width, 1).data;
      const inRain = () => canvas.closest<HTMLElement>(".hero-binary-art")!.dataset.phase === "raining";
      let time: number;
      let previous: Uint8ClampedArray;
      // Compare adjacent paints across the phase change.
      do {
        previous = row();
        time = await nextFrame();
      } while (inRain());
      return { advanced: row().some((value, i) => value !== previous[i]), delay: time - navigation.loadEventStart };
    });
    expect(delay).toBeGreaterThanOrEqual(990);
    expect(delay).toBeLessThan(1500);
    expect(advanced, `repeated rain frame at ${viewport.width}px`).toBe(true);
  }
});

test("a late atlas starts assembly without another one-second wait", async ({ page }) => {
  await page.clock.install();
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/images/brain/*/atlas-*.webp*", async route => {
    await ready;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.locator(".ruler-milestone")).toHaveCount(6);
  await page.clock.fastForward(1500);
  release();
  const artwork = page.locator(".hero-binary-art");
  await expect(artwork).toHaveAttribute("data-ready", "true");
  await expect(artwork).toHaveAttribute("data-phase", "assembling", { timeout: 800 });
  await expect(artwork).toHaveAttribute("data-phase", "complete", { timeout: 5000 });
});

test("slow frames don't stretch the gathering animation past three seconds", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const artwork = page.locator(".hero-binary-art");
  await expect(artwork).toHaveAttribute("data-ready", "true");
  await page.clock.pauseAt(new Date("2026-01-01T12:05:00Z"));
  // Each jump runs only one animation frame, simulating a busy browser.
  await page.clock.fastForward(100);
  await expect(artwork).toHaveAttribute("data-phase", "assembling");
  for (let step = 1; step < 30; step++) await page.clock.fastForward(100);
  await expect(artwork).toHaveAttribute("data-phase", "complete");
});

test("brain assembly bounds repaint work and stops drawing after completion", async ({ page }) => {
  await page.addInitScript(() => {
    window.brainDraws = { total: 0, peak: 0 };
    let frameDraws = 0;
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, ...coordinates: number[]) {
      if (this.canvas.classList.contains("hero-brain-canvas")) {
        frameDraws++;
        window.brainDraws.total++;
        window.brainDraws.peak = Math.max(window.brainDraws.peak, frameDraws);
      }
      return Reflect.apply(original, this, [image, ...coordinates]);
    };
    function sample() { frameDraws = 0; requestAnimationFrame(sample); }
    requestAnimationFrame(sample);
  });
  await page.goto("/");
  await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-phase", "complete", { timeout: 10000 });
  const draws = await page.evaluate(() => window.brainDraws);
  // A regression to repainting all ~6,000 glyphs would exceed this budget.
  expect(draws.peak).toBeLessThan(900);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.brainDraws.total)).toBe(draws.total);
});

test("Retina artwork keeps the same sharp resolution through the final assembly frame", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  try {
    await page.goto("/");
    await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
    const canvas = page.locator(".hero-brain-canvas");
    const initial = await canvas.evaluate((element: HTMLCanvasElement) => ({
      width: element.width,
      height: element.height,
      displayWidth: element.getBoundingClientRect().width,
    }));
    expect(initial.width).toBe(Math.round(initial.displayWidth * 2));
    const frames = await canvas.evaluate((element: HTMLCanvasElement) => new Promise<{ width: number; height: number; phase: string }[]>(resolve => {
      const samples: { width: number; height: number; phase: string }[] = [];
      function sample() {
        const phase = element.closest<HTMLElement>(".hero-binary-art")!.dataset.phase!;
        samples.push({ width: element.width, height: element.height, phase });
        if (phase === "complete") resolve(samples);
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }));
    expect(frames.some(frame => frame.phase === "assembling")).toBe(true);
    expect(frames.at(-1)!.phase).toBe("complete");
    expect([...new Set(frames.map(frame => `${frame.width}x${frame.height}`))]).toEqual([`${initial.width}x${initial.height}`]);
  } finally {
    await context.close();
  }
});

test("reduced motion shows a stable brain poster without loading the animation atlas", async ({ page }) => {
  const atlasRequests: string[] = [];
  page.on("request", request => {
    if (/\/images\/brain\/v\d+\/atlas-/.test(request.url())) atlasRequests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const artwork = page.locator(".hero-binary-art");
  const poster = page.locator(".hero-brain-poster");
  await expect(artwork).toHaveAttribute("data-phase", "complete");
  await expect(poster).toBeVisible();
  await expect(page.locator(".hero-brain-canvas")).toHaveCSS("opacity", "0");
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    expect(await poster.evaluate((image: HTMLImageElement) => new URL(image.currentSrc).pathname)).toMatch(/\/still-[12]x\.webp$/);
    const before = await poster.evaluate((image: HTMLImageElement) => ({ source: image.currentSrc, width: image.width, height: image.height }));
    await page.waitForTimeout(150);
    expect(await poster.evaluate((image: HTMLImageElement) => ({ source: image.currentSrc, width: image.width, height: image.height }))).toEqual(before);
  }
  expect(atlasRequests).toEqual([]);
});

test("rain wraps outside the image and does not jump after a delayed frame", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await page.addInitScript(() => {
    const motion = { pops: 0, maxStep: 0, paintedGlyphs: 0 };
    (window as unknown as { rainMotion: typeof motion }).rainMotion = motion;
    const positions = new Map<string, number>();
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args: Parameters<typeof text>) {
      motion.paintedGlyphs++;
      return Reflect.apply(text, this, args);
    };
    CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, ...coordinates: number[]) {
      if (this.canvas.classList.contains("hero-brain-canvas")) {
        const key = `${coordinates[0]}:${coordinates[1]}`;
        const y = coordinates[5];
        const previous = positions.get(key);
        if (previous !== undefined) {
          const step = Math.abs(y - previous);
          if (step < 40) motion.maxStep = Math.max(motion.maxStep, step);
          else if (previous < 588 && previous + 124 > 12) motion.pops++;
        }
        positions.set(key, y);
      }
      return Reflect.apply(draw, this, [image, ...coordinates]);
    };
  });
  const release = await openDuringRain(page);
  await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const until = performance.now() + 160;
    while (performance.now() < until) { /* simulate an unrelated long task */ }
  });
  await page.waitForTimeout(1500);
  release();
  const motion = await page.evaluate(() => (window as unknown as { rainMotion: { pops: number; maxStep: number; paintedGlyphs: number } }).rainMotion);
  expect(motion.paintedGlyphs).toBe(0);
  expect(motion.pops).toBe(0);
  expect(motion.maxStep).toBeGreaterThan(0);
  expect(motion.maxStep).toBeLessThan(10);
});
