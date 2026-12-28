import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

test("the homepage heading fits in the first 14 KiB of compressed HTML", async ({ request }) => {
  const response = await request.get("/");
  const html = await response.text();
  const end = html.indexOf("</h1>");
  expect(end).toBeGreaterThan(0);
  const intro = html.slice(0, end + "</h1>".length);
  expect(intro).not.toContain("data:image/jpeg;base64,");
  expect(intro).not.toContain(".portfolio-grid{");
  // Measure the production inline CSS. The dev server injects its own tooling.
  if (intro.includes('data-precedence="next"')) {
    expect(gzipSync(intro).byteLength).toBeLessThan(14 * 1024);
  }
});

test("the initial document uses soft Mist before external styles or scripts load", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.route("**/*.css", route => route.abort());
  await page.goto("/");
  const colors = await page.locator("html").evaluate(element => ({
    background: getComputedStyle(element).backgroundColor,
    scheme: getComputedStyle(element).colorScheme,
  }));
  expect(colors).toEqual({ background: "rgb(216, 223, 227)", scheme: "light" });
  await expect(page.locator(".hero-copy h1")).toBeVisible();
  await context.close();
});

test("rain is present before JavaScript loads", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 1400 } });
  const page = await context.newPage();
  await page.goto("/");
  const poster = page.locator(".hero-brain-poster");
  await expect(poster).toBeVisible();
  expect(await poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await context.close();
});

test("hero does not hide or move when JavaScript hydrates", async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/_next/static/**/*.js", async route => {
    await ready;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(".hero-copy h1")).toBeVisible();
  // With scripts deliberately stalled, WebKit may wait for window.load
  // before resolving fonts.ready. Wait for the actual hero face instead.
  await page.locator(".hero-copy h1").evaluate(async heading => {
    const style = getComputedStyle(heading);
    const [primary] = style.fontFamily.split(",");
    await document.fonts.load(`${style.fontWeight} ${style.fontSize} ${primary}`);
  });
  await page.evaluate(() => {
    const samples: { y: number; opacity: number }[] = [];
    (window as unknown as { heroSamples: typeof samples }).heroSamples = samples;
    const start = performance.now();
    function sample() {
      const element = document.querySelector(".hero-copy h1")!;
      samples.push({ y: element.getBoundingClientRect().top, opacity: Number(getComputedStyle(element).opacity) });
      if (performance.now() - start < 2200) requestAnimationFrame(sample);
    }
    sample();
  });
  release();
  await expect(page.locator(".ruler-milestone")).toHaveCount(6);
  await page.waitForTimeout(650);
  const samples = await page.evaluate(() => (window as unknown as { heroSamples: { y: number; opacity: number }[] }).heroSamples);
  expect(Math.min(...samples.map(sample => sample.opacity))).toBe(1);
  expect(Math.max(...samples.map(sample => sample.y)) - Math.min(...samples.map(sample => sample.y))).toBeLessThan(1);
});

test("the mobile artwork stays in place while the heading font loads", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/*.woff2*", async route => {
    await gate;
    await route.continue();
  });
  const art = page.locator(".hero-binary-art");
  const position = () => art.evaluate(element => element.getBoundingClientRect().top);
  let before: number;
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect(art).toBeVisible();
    before = await position();
  } finally {
    release();
  }
  await page.evaluate(() => document.fonts.ready);
  expect(Math.abs(await position() - before)).toBeLessThan(1);
});

test("the poster stays visible while the digit atlas loads", async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/images/brain/*/atlas-*.webp*", async route => {
    await ready;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const artwork = page.locator(".hero-binary-art");
  const poster = page.locator(".hero-brain-poster");
  await expect(poster).toBeVisible();
  await expect(page.locator(".hero-brain-canvas")).toHaveCSS("opacity", "0");
  await expect(page.locator(".ruler-milestone")).toHaveCount(6);
  const before = await artwork.boundingBox();
  release();
  await expect(artwork).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".hero-brain-canvas")).toHaveCSS("opacity", "1");
  await expect(poster).toBeHidden();
  expect(await artwork.boundingBox()).toEqual(before);
});
