import { expect, test } from "@playwright/test";
import { BRAIN_ASSET_PATH, rainPoster } from "../components/hero/brain-assets";
import tiles from "../components/hero/brain-atlas.json";
import { LOOP_HEIGHT, segments, wrap } from "../components/hero/brain-layout";

test("rain moves before hydration and the first canvas frame continues from the poster", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/_next/static/**/*.js", async route => {
    await gate;
    await route.continue();
  });
  const hero = page.locator(".hero-binary-art");
  const transform = () => hero.evaluate(el => getComputedStyle(el, "::before").transform);
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(transform).not.toBe("none");
    const first = await transform();
    await expect.poll(transform).not.toBe(first);
    await hero.evaluate(el => {
      const rain = el.getAnimations({ subtree: true }).find(a =>
        a instanceof CSSAnimation && a.animationName === "intro-rain")!;
      rain.pause();
      rain.currentTime = Number(rain.effect!.getTiming().duration) / 2;
      const canvas = el.querySelector("canvas")!;
      const context = canvas.getContext("2d")!;
      const draw = context.drawImage;
      context.drawImage = function (image, ...coordinates: number[]) {
        canvas.dataset.firstY = String(coordinates[5]);
        context.drawImage = draw;
        return Reflect.apply(draw, this, [image, ...coordinates]);
      };
    });
  } finally {
    release();
  }
  await expect(hero).toHaveAttribute("data-ready", "true");
  const tile = tiles[0];
  const firstY = await hero.locator("canvas").getAttribute("data-first-y");
  expect(Number(firstY)).toBeCloseTo(wrap(segments[tile.index].phase + LOOP_HEIGHT / 2) + tile.dy, 1);
  expect(await transform()).toBe("none");
});

for (const profile of [
  { name: "mobile Retina", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, scale: 1 },
  { name: "desktop Retina", viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, scale: 1 },
  { name: "stacked Retina", viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 2, scale: 2 },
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
    await page.setViewportSize({ width: 1100, height: 1000 });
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
    expect(requests).toEqual([rainPoster(1)]);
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

for (const { name, width, height, scale } of [
  { name: "phone", width: 390, height: 844, scale: 1 },
  { name: "portrait iPad", width: 820, height: 1180, scale: 2 },
  { name: "landscape iPad", width: 1180, height: 820, scale: 2 },
] as const) {
  test(`${name} fetches the matching atlas during script download and reuses it on hydration`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true });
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
      await expect.poll(() => sheets).toEqual([`${BRAIN_ASSET_PATH[scale]}/atlas-${scale}x.webp`]);
      release();
      await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
      expect(sheets).toHaveLength(1);
      expect(await page.evaluate(() => performance.getEntriesByName("hero-ready").length)).toBe(1);
    } finally {
      release();
      await page.close();
    }
  });
}

for (const action of ["scroll", "rotate"] as const) {
  test(`short landscape phone defers both images until ${action}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true });
    const requests: string[] = [];
    page.on("request", request => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/images/brain/")) requests.push(pathname);
    });
    const hero = page.locator(".hero-binary-art");
    try {
      await page.goto("/");
      await page.locator("#work[data-prepared]").waitFor();
      expect(await hero.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(390);
      expect(requests).toEqual([]);
      if (action === "scroll") {
        await page.evaluate(() => scrollTo({ top: 180, behavior: "instant" }));
      } else {
        await page.setViewportSize({ width: 390, height: 844 });
      }
      const scale = action === "scroll" ? 2 : 1;
      await expect(hero).toHaveAttribute("data-atlas-scale", String(scale));
      await expect(hero).toHaveAttribute("data-ready", "true");
      expect(requests.sort()).toEqual([`${BRAIN_ASSET_PATH[scale]}/atlas-${scale}x.webp`, rainPoster(scale)]);
      if (action === "scroll") await expect(hero).toHaveAttribute("data-phase", "assembling");
    } finally {
      await page.close();
    }
  });
}

test("landscape phones without JavaScript still get a full native poster", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  try {
    await page.goto("/");
    const poster = page.locator(".hero-brain-poster");
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 2000 ? img.currentSrc : ""))
      .toContain(rainPoster(2));
  } finally {
    await page.close();
  }
});

test("an atlas finishing below the fold after rotation draws on first reveal", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 });
  const hero = page.locator(".hero-binary-art");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/atlas-2x.webp", async route => {
    await gate;
    await route.continue();
  });
  try {
    const pending = page.waitForRequest("**/atlas-2x.webp");
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await pending;
    await page.locator("#work[data-prepared]").waitFor();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(hero.locator("canvas")).toHaveJSProperty("width", 0);
    release();
    await expect(hero).toHaveAttribute("data-atlas-scale", "2");
    await expect(hero).not.toHaveAttribute("data-ready");
    await page.evaluate(() => scrollTo({ top: 180, behavior: "instant" }));
    await expect(hero).toHaveAttribute("data-ready", "true");
    const width = await hero.evaluate(el => Math.round(el.getBoundingClientRect().width * 2));
    await expect(hero.locator("canvas")).toHaveJSProperty("width", width);
  } finally {
    release();
    await page.close();
  }
});

test("Retina deep links skip the early atlas", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 });
  const sheets: string[] = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.includes("/atlas-")) sheets.push(pathname);
  });
  try {
    await page.goto("/#work");
    await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-phase", "complete");
    expect(sheets).toEqual([]);
  } finally {
    await page.close();
  }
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
