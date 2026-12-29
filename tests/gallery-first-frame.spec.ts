import { expect, test, type Locator, type Page } from "@playwright/test";

for (const width of [390, 820, 1440]) {
  test(`category artwork is present on its first visible frame at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 844 });
    await page.goto("/");
    await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
    await page.locator(".portfolio-tabs").evaluate(element => element.scrollIntoView({ block: "start", behavior: "instant" }));

    for (const [category, selector] of [
      ["research", '[data-artwork="cml"] .animated-artwork-scene'],
      ["awards", '[data-artwork="cvrp"] svg'],
      ["work", '[data-artwork="amazon"] [aria-label="Configuration file diff"]'],
    ]) {
      const frames = await page.evaluate(({ category, selector }) => new Promise<boolean[]>(resolve => {
        const tab = document.getElementById(`gallery-tab-${category}`)!;
        const panel = document.getElementById(tab.getAttribute("aria-controls")!)!;
        const samples: boolean[] = [];
        const start = performance.now();
        tab.click();
        function sample() {
          if (!panel.hidden) {
            const grid = panel.querySelector(".portfolio-grid")!;
            const artwork = panel.querySelector(selector);
            samples.push(!!artwork?.checkVisibility({ contentVisibilityAuto: true }) && Number(getComputedStyle(grid).opacity) > .8);
          }
          if (samples.at(-1) || performance.now() - start > 1500) resolve(samples);
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }), { category, selector });
      expect(frames.length).toBeGreaterThan(0);
      expect(frames, `${category} exposed an empty visual before its artwork was ready`).not.toContain(false);
    }
  });
}

test("illustrated previews are already present before JavaScript or scrolling", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator('[data-artwork="amazon"] [aria-label="Configuration file diff"]')).toContainText(/v41.*v42/s);
  await expect(page.locator('[data-artwork="amazon"] [aria-label^="Forecast pipeline"]')).toHaveCSS("display", "flex");
  await expect(page.locator('[data-artwork="amazon"] [data-origin]')).toBeVisible();
  for (const kind of ["cml", "wasserstein", "aster", "gcinf", "speed", "cvrp", "embers"]) {
    await expect(page.locator(`[data-artwork="${kind}"] svg`).first()).toBeAttached();
  }
  await context.close();
});

test("a delayed gallery script keeps the first frame and the first tap", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/");
  await page.locator("#work[data-prepared]").waitFor();
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".portfolio-panel[data-interactive]")).toHaveCount(0);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const scripts: string[] = [];
  await page.route(url => url.pathname.endsWith(".js"), async route => {
    scripts.push(route.request().url());
    await gate;
    await route.continue();
  });
  try {
    await page.getByRole("tab", { name: "Research" }).click();
    await expect.poll(() => scripts.length).toBeGreaterThan(0);
    await expect(page.locator('[data-artwork="cml"] .paired-replies').first()).toBeVisible();
    await page.getByRole("button", { name: "Expand Creative Machines Lab preview" }).click();
    await expect(page.locator("#research[data-interactive]")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole("dialog", { name: "Creative Machines Lab enlarged preview" })).toBeVisible();
  await expect(page.locator("#awards[data-interactive]")).toHaveCount(0);
});

test("a cold switch to Awards has visible artwork before external images arrive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/(media|images|_next\/image)\b/, async route => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/#work", { waitUntil: "domcontentloaded" });
    await page.locator('.hero-binary-art[data-phase="complete"]').waitFor();
    const frames = await page.evaluate(() => new Promise<boolean[]>(resolve => {
      document.getElementById("gallery-tab-awards")!.click();
      requestAnimationFrame(() => {
        const images = document.querySelectorAll<HTMLImageElement>('#awards img:not([aria-hidden="true"])');
        resolve([...images].map(img => img.naturalWidth > 0 || getComputedStyle(img).backgroundImage.includes("data:image/webp")));
      });
    }));
    expect(frames).toHaveLength(4);
    expect(frames).not.toContain(false);
  } finally {
    release();
  }
});

test("heavy work images wait until nearby and compact frames survive slow tab changes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requests = new Set<string>();
  await page.route(/\/media\/(embers-(walkthrough|\d+)\.webp|(quantiv|fdre)-preview(-poster\.jpg|\.mp4)|research\/f1-optimized-.*\.webp)/, async route => {
    requests.add(new URL(route.request().url()).pathname);
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/");
    await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
    expect([...requests].filter(path => !path.includes("/research/"))).toEqual([]);
    const poster = page.locator('[data-artwork="quantiv"] .product-browser-poster');
    await expect(poster).toHaveAttribute("src", /^data:image\/webp/);
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await page.getByRole("tab", { name: "Awards" }).click();
    const pressure = page.locator('.speed-panel img[data-cfd-field="pressure"]');
    await expect(pressure).toBeVisible();
    await expect(pressure).toHaveCSS("background-image", /data:image\/webp/);
    await page.getByRole("tab", { name: "Research" }).click();
    await page.getByRole("tab", { name: "Work", exact: true }).click();
    await poster.scrollIntoViewIfNeeded();
    await expect.poll(() => requests.has("/media/quantiv-preview-poster.jpg")).toBe(true);
    await page.getByRole("button", { name: "Expand Quantiv preview" }).click();
    const enlarged = page.getByRole("dialog", { name: "Quantiv enlarged preview" }).locator(".product-browser-poster");
    await expect(enlarged).toBeVisible();
    await expect(enlarged).toHaveCSS("background-image", /data:image\/webp/);
    await page.keyboard.press("Escape");

    const embers = page.locator('[data-artwork="embers"]');
    await embers.scrollIntoViewIfNeeded();
    await expect.poll(() => requests.has("/media/embers-0.webp")).toBe(true);
    expect(requests.has("/media/embers-walkthrough.webp")).toBe(false);
    await expect.poll(() => [...requests].filter(url => /embers-\d+\.webp/.test(url)).length).toBe(5);
    await expect(embers.locator(".animated-artwork")).toHaveAttribute("data-stage", "0");
    await expect(embers.locator('defs image[href^="/media/embers-"]')).toHaveCount(1);
    await expect(embers.locator('.eflow-detection-view image[href^="/media/embers-1.webp?v="]')).toBeAttached();
    await expect(embers.locator(".eflow-detection-view canvas")).toHaveCount(0);
    await expect(embers.locator('defs image[href^="data:image/webp"]')).toBeAttached();
    release();
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1000);
  } finally {
    release();
  }
});

async function openEmbersAtDetect(page: Page) {
  await page.clock.install({ time: 0 });
  await page.goto("/");
  await page.clock.pauseAt(60_000);
  const embers = page.locator('[data-artwork="embers"]');
  await embers.scrollIntoViewIfNeeded();
  await expect(embers.locator(".animated-artwork")).toHaveAttribute("data-stage", "0");
  await expect(embers.locator('.eflow-detection-view image[href^="/media/embers-1.webp?v="]')).toBeAttached();
  return embers;
}

async function expectLastEmbersStrip(embers: Locator) {
  const animation = embers.locator(".animated-artwork");
  await expect(animation).toHaveAttribute("data-running", "true");
  // The last strip is only mounted briefly during Track.
  await embers.page().clock.runFor(3800);
  await expect(animation).toHaveAttribute("data-stage", "1");
  await expect(embers.locator('.eflow-detection-view image[href^="/media/embers-4.webp?v="]')).toBeAttached();
  await expect(embers.locator(".eflow-detection-view canvas")).toHaveCount(0);
}

test("rotating during Detect keeps the preloaded Embers images through Track", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const embers = await openEmbersAtDetect(page);
  await embers.getByRole("button", { name: "Expand Embers preview" }).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expectLastEmbersStrip(embers);
});

test("Embers uses the original images when bitmap decoding is unavailable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "createImageBitmap", { value: undefined }));
  const requests: string[] = [];
  await page.route(url => /\/media\/embers-[1-4]\.webp$/.test(url.pathname), route => {
    requests.push(route.request().url());
    return route.continue();
  });
  const embers = await openEmbersAtDetect(page);
  await expect(embers.locator(".eflow-detection-view canvas")).toHaveCount(0);
  await expectLastEmbersStrip(embers);
  await expect.poll(() => new Set(requests).size).toBe(4);
  expect(requests).toHaveLength(4);
});

for (const width of [390, 820, 1440]) {
  test(`hidden panels stay out of layout and image loading at ${width}px until intent`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 844 });
    const requests = new Set<string>();
    page.on("request", request => {
      const { pathname, searchParams } = new URL(request.url());
      const asset = searchParams.get("url") ?? pathname;
      if (/^\/(images\/(usaco|awards)|media\/research)\//.test(asset)) requests.add(asset);
    });
    await page.goto("/");
    await page.locator("#work[data-prepared]").waitFor();
    await page.waitForLoadState("networkidle");
    expect([...requests]).toEqual([]);
    await page.locator(".portfolio-tabs").scrollIntoViewIfNeeded();
    await expect(page.locator("#awards")).toHaveCSS("display", "none");
    await expect(page.locator("#research")).toHaveCSS("display", "none");
    expect([...requests]).toEqual([]);
    const awards = page.getByRole("tab", { name: "Awards" });
    await awards.focus();
    await expect(awards).toHaveAttribute("aria-selected", "false");
    await expect.poll(() => page.locator("#awards img").evaluateAll(images =>
      images.every(image => (image as HTMLImageElement).naturalWidth > 0),
    )).toBe(true);
    await awards.press("Enter");
    await expect(page.locator("#awards")).toBeVisible();
    expect([...requests].some(path => path.includes("/f1-optimized-pressure"))).toBe(true);
  });
}

test("finishing brain decoding does not start downloading hidden figures", async ({ page }) => {
  await page.addInitScript(() => {
    const decode = window.createImageBitmap;
    const pending = new Promise<void>(resolve => {
      (window as unknown as { releaseBrainDecode: () => void }).releaseBrainDecode = resolve;
    });
    window.createImageBitmap = async (...args: unknown[]) => {
      if (args[0] instanceof Blob && args[0].type === "image/webp") await pending;
      return Reflect.apply(decode, window, args);
    };
  });
  const figures: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/research/f1-optimized-pressure")) figures.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".hero-binary-art")).not.toHaveAttribute("data-ready", "true");
  expect(figures).toEqual([]);
  await page.evaluate(() => (window as unknown as { releaseBrainDecode: () => void }).releaseBrainDecode());
  await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
  await page.waitForLoadState("networkidle");
  expect(figures).toEqual([]);
  await page.getByRole("tab", { name: "Awards" }).click();
  await expect.poll(() => figures.length).toBe(1);
});
