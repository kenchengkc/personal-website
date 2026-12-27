import { expect, test } from "@playwright/test";
import { BRAIN_ASSET_PATH } from "../components/hero/brain-assets";

for (const profile of [
  { name: "mobile Retina", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, scale: 1 },
  { name: "desktop Retina", viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, scale: 2 },
] as const) {
  test(`${profile.name} downloads one poster and the right atlas, preserving resolution through assembly`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: profile.viewport, deviceScaleFactor: profile.deviceScaleFactor });
    const page = await context.newPage();
    const requests: string[] = [];
    page.on("request", request => {
      if (new URL(request.url()).pathname.startsWith("/images/brain/")) requests.push(request.url());
    });
    let release!: () => void;
    const ready = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/images/brain/*/atlas-*.webp*", async route => {
      await ready;
      await route.continue();
    });
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const artwork = page.locator(".hero-binary-art");
      const poster = page.locator(".hero-brain-poster");
      const canvas = page.locator(".hero-brain-canvas");
      await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(poster).toBeVisible();
      await expect(canvas).toHaveCSS("opacity", "0");
      const before = await artwork.boundingBox();
      const posterSource = await poster.evaluate((image: HTMLImageElement) => image.currentSrc);
      release();
      await expect(artwork).toHaveAttribute("data-ready", "true");
      await expect(canvas).toHaveCSS("opacity", "1");
      await expect(poster).toBeHidden();
      expect(await artwork.boundingBox()).toEqual(before);

      const atlasRequests = requests.filter(url => /\/atlas-/.test(url));
      const posterRequests = requests.filter(url => /\/(rain|still)-/.test(url));
      expect(atlasRequests.map(url => new URL(url).pathname)).toEqual([`${BRAIN_ASSET_PATH[profile.scale]}/atlas-${profile.scale}x.webp`]);
      expect(posterRequests).toEqual([posterSource]);
      expect(new URL(posterSource).pathname).toMatch(/\/rain-[12]x\.webp$/);

      const initial = await canvas.evaluate((element: HTMLCanvasElement) => ({ width: element.width, height: element.height, displayWidth: element.getBoundingClientRect().width }));
      expect(initial.width).toBe(Math.round(initial.displayWidth * 2));
      const frames = await canvas.evaluate((element: HTMLCanvasElement) => new Promise<{ width: number; height: number; phase: string }[]>(resolve => {
        const samples: { width: number; height: number; phase: string }[] = [];
        window.scrollTo({ top: 1, behavior: "instant" });
        function sample() {
          const phase = element.closest<HTMLElement>(".hero-binary-art")!.dataset.phase!;
          samples.push({ width: element.width, height: element.height, phase });
          if (phase === "complete") resolve(samples);
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }));
      expect(frames.some(frame => frame.phase === "assembling")).toBe(true);
      expect([...new Set(frames.map(frame => `${frame.width}x${frame.height}`))]).toEqual([`${initial.width}x${initial.height}`]);
      expect(requests.filter(url => /\/atlas-/.test(url))).toHaveLength(1);
    } finally {
      release();
      await context.close();
    }
  });
}

test("a failed mobile atlas does not discard a newer desktop atlas request", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  let failSmall!: () => void;
  let releaseLarge!: () => void;
  const smallGate = new Promise<void>(resolve => { failSmall = resolve; });
  const largeGate = new Promise<void>(resolve => { releaseLarge = resolve; });
  await page.route("**/images/brain/*/atlas-1x.webp*", async route => {
    await smallGate;
    await route.abort("failed");
  });
  await page.route("**/images/brain/*/atlas-2x.webp*", async route => {
    await largeGate;
    await route.continue();
  });

  try {
    const smallRequested = page.waitForRequest("**/images/brain/*/atlas-1x.webp*");
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await smallRequested;
    const largeRequested = page.waitForRequest("**/images/brain/*/atlas-2x.webp*");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await largeRequested;

    const smallFailed = page.waitForEvent("requestfailed", request => /\/atlas-1x\.webp/.test(request.url()));
    failSmall();
    await smallFailed;
    // Let the old image's decode rejection settle before the newer image loads.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.locator(".hero-brain-poster")).toBeVisible();
    releaseLarge();

    const artwork = page.locator(".hero-binary-art");
    await expect(artwork).toHaveAttribute("data-ready", "true");
    await expect(artwork).toHaveAttribute("data-atlas-scale", "2");
    await expect(page.locator(".hero-brain-canvas")).toHaveCSS("opacity", "1");
  } finally {
    failSmall();
    releaseLarge();
    await context.close();
  }
});

for (const hash of ["work", "research"]) {
  test(`#${hash} skips the animation and loads a finished poster only on return`, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", request => {
      if (request.url().includes("/images/brain/")) requests.push(new URL(request.url()).pathname);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/#${hash}`);
    const hero = page.locator(".hero-binary-art");
    await expect(page.locator(`#gallery-tab-${hash}`)).toHaveAttribute("aria-selected", "true");
    await expect(hero).toHaveAttribute("data-phase", "complete");
    await expect.poll(() => hero.evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThan(0);
    expect(requests).toEqual([`${BRAIN_ASSET_PATH[1]}/rain-1x.webp`]);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const poster = hero.locator("img");
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0 ? img.currentSrc : ""))
      .toContain(`${BRAIN_ASSET_PATH[1]}/still-1x.webp`);
    await expect(poster).toBeVisible();
    await expect(hero.locator("canvas")).toHaveCSS("opacity", "0");
    expect(requests.some(url => url.includes("/atlas-"))).toBe(false);
  });
}

test("scrolling past the animation settles it without running a hidden assembly", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".hero-binary-art");
  await expect(hero).toHaveAttribute("data-ready", "true");
  await page.locator("#work").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(hero).toHaveAttribute("data-phase", "complete", { timeout: 1000 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(hero.locator("canvas")).toHaveCSS("opacity", "1");
  await expect(hero).toHaveAttribute("data-phase", "complete");
});

test("mobile fetches the small atlas during script download and reuses it on hydration", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sheets: string[] = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.includes("/atlas-")) sheets.push(pathname);
  });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/_next/static/**/*.js", async route => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator(".hero-brain-poster")).toBeVisible();
    await expect.poll(() => sheets).toEqual([`${BRAIN_ASSET_PATH[1]}/atlas-1x.webp`]);
  } finally {
    release();
  }
  await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
  expect(sheets).toHaveLength(1);
});

test("mobile reduced motion only requests the finished artwork", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: string[] = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/images/brain/")) requests.push(pathname);
  });
  await page.goto("/");
  await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-phase", "complete");
  await expect(page.locator(".hero-brain-poster")).toBeVisible();
  expect(requests).toEqual([`${BRAIN_ASSET_PATH[1]}/still-1x.webp`]);
});
