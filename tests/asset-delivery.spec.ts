import { expect, test } from "@playwright/test";
import { site } from "../lib/site";

test("canonical links keep each page's path on the preferred domain", async ({ request }) => {
  for (const path of ["/", "/blog", "/projects/quantiv"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    const html = await response.text();
    const links = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    expect(links).toHaveLength(1);
    expect(new URL(links[0][1]).href).toBe(new URL(path, site.url).href);
  }
});

test("the skill logos render from one shared SVG", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/images/skills")) requests.push(pathname);
  });
  await page.goto("/#skills");
  const logos = page.locator("#skills .skill-logo use");
  await expect(logos.first()).toBeAttached();
  await expect.poll(() => logos.evaluateAll(elements =>
    elements.filter(element => !(element as SVGUseElement).getBBox().width).map(element => element.getAttribute("href")),
  )).toEqual([]);
  expect(requests).toEqual(["/images/skills.svg"]);
});

test("skill gradients have a fallback when WebKit cannot resolve them", async ({ request }) => {
  const response = await request.get("/images/skills.svg");
  expect(response.ok()).toBe(true);
  // An unpainted path still has a bounding box in an external SVG symbol.
  expect(await response.text()).not.toMatch(/(?:fill|stroke)="url\(#[^)]+\)"/);
});

test("each skill group links to an example and expands without losing its tools", async ({ page }) => {
  await page.goto("/#skills");
  const skills = page.locator("#skills");
  const items = skills.locator(".skill-item:visible");
  const concepts = skills.locator(".skill-row").filter({ hasText: "ML Infrastructure" })
    .locator(".skill-concepts .skill-item:visible");
  const data = skills.locator(".skill-row").filter({ hasText: "Data + Retrieval" });
  for (const width of [1440, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(items).toHaveCount(41);
    await expect(concepts).toHaveText(["Distributed Systems", "GPU Profiling"]);
    await expect(data.getByText("Query Optimization", { exact: true })).toBeVisible();
    expect(await concepts.evaluateAll(([first, second]) => first.getBoundingClientRect().top === second.getBoundingClientRect().top)).toBe(true);
    const examples = skills.getByRole("link");
    await expect(examples).toHaveCount(5);
    expect(await examples.evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual([
      site.links.mlflowPlans, "/projects/aster#kernels", site.links.fdre, "/projects/quantiv", site.links.fdreRepo,
    ]);
    await skills.getByRole("button", { name: "Show all 54" }).click();
    await expect(items).toHaveCount(54);
    await expect(skills.getByText("Kernel Fusion")).toBeVisible();
    await expect(skills.getByText("Hugging Face Transformers")).toBeVisible();
    await skills.getByRole("button", { name: "Show fewer" }).press("Enter");
    await expect(items).toHaveCount(41);
  }
});

test("ML and data skills fit their desktop and mobile layouts", async ({ page }) => {
  await page.goto("/#skills");
  await page.evaluate(() => document.fonts.ready);
  const groups = page.locator(".skill-row").filter({ hasText: /ML Infrastructure|Data \+ Retrieval|Machine Learning/ });
  const lineCounts = () => groups.evaluateAll(rows => rows.map(row =>
    new Set(Array.from(row.querySelectorAll<HTMLElement>(".skill-item:not([hidden])"), item => item.offsetTop)).size,
  ));
  const desktopWidths = [1440, 1280, 1240, 1152, 1024];
  for (const width of [...desktopWidths, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const [infraLines, dataLines] = await lineCounts();
    const expectedLines = width === 390 ? 2 : 1;
    expect(infraLines, `ML Infrastructure at ${width}px`).toBe(expectedLines);
    expect(dataLines, `Data + Retrieval at ${width}px`).toBe(expectedLines);
  }
  await page.getByRole("button", { name: "Show all 54" }).click();
  const machineLearning = groups.filter({ hasText: "Machine Learning" });
  for (const skill of ["LightGBM", "XGBoost"]) {
    const logo = machineLearning.locator(".skill-item").filter({ hasText: skill }).locator("use");
    await expect(logo).toHaveAttribute("href", new RegExp(`^/images/skills[.]svg[?]v=[a-f0-9]{12}#${skill.toLowerCase()}$`));
  }
  for (const [width, maxLines] of [...desktopWidths.map(width => [width, 2]), [720, 2], [390, 5], [320, 6]]) {
    await page.setViewportSize({ width, height: 1000 });
    const [infraLines, dataLines, mlLines] = await lineCounts();
    if (width >= 1024) expect(infraLines, `ML Infrastructure at ${width}px`).toBe(2);
    expect(dataLines, `Data + Retrieval at ${width}px`).toBeLessThanOrEqual(maxLines);
    expect(mlLines, `Machine Learning at ${width}px`).toBeLessThanOrEqual(maxLines);
  }
});

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`font files download once at ${viewport.width}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const fonts: string[] = [];
    page.on("request", request => {
      if (new URL(request.url()).pathname.endsWith(".woff2")) fonts.push(request.url());
    });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    // CSS and early preloads must agree on the entire URL, including any
    // deployment query parameter, so the browser can reuse each response.
    const preloads = await page.locator('link[rel="preload"][as="font"]').evaluateAll(elements =>
      elements.map(element => (element as HTMLLinkElement).href),
    );
    // Only the text face is critical. The desktop ruler uses a second
    // face, which should never be requested on the phone.
    expect(preloads).toHaveLength(1);
    expect(fonts).toContain(preloads[0]);
    await page.locator("#work[data-prepared]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const expected = viewport.width === 390 ? 1 : 2;
    expect(fonts).toHaveLength(expected);
    expect(new Set(fonts.map(url => new URL(url).pathname)).size).toBe(expected);
    await context.close();
  });
}

test("dedicated icons preserve their dimensions and use immutable versioned URLs", async ({ page, request }) => {
  await page.goto("/");
  const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll(elements =>
    elements.map(element => ({ href: element.getAttribute("href")!, sizes: element.getAttribute("sizes")! })),
  );
  expect(icons).toEqual(expect.arrayContaining([
    { href: "/images/icons/v1/favicon-32.png", sizes: "32x32" },
    { href: "/images/icons/v1/favicon-48.png", sizes: "48x48" },
    { href: "/images/icons/v1/apple-touch-icon.png", sizes: "180x180" },
  ]));
  expect(icons.some(icon => icon.href.includes("kclogo.png"))).toBe(false);

  for (const icon of icons) {
    const response = await request.get(icon.href);
    expect(response.ok()).toBe(true);
    expect(response.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    const bytes = await response.body();
    const size = Number(icon.sizes.split("x")[0]);
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    expect(bytes.readUInt32BE(16)).toBe(size);
    expect(bytes.readUInt32BE(20)).toBe(size);
    expect(bytes.length).toBeLessThan(size === 180 ? 40_000 : 8_000);
  }

  // The original unversioned logo must remain replaceable between deployments.
  const original = await request.head("/images/kclogo.png");
  expect(original.headers()["cache-control"]).not.toContain("immutable");
});

test("on phones the hidden gallery and skills wait for a visit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const images = new Set<string>();
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (/^\/(images\/(awards\/|skills\.svg)|media\/research\/)/.test(pathname)) images.add(pathname);
  });
  await page.goto("/");
  await page.locator("#work[data-prepared]").waitFor();
  await page.waitForLoadState("networkidle");
  expect([...images]).toEqual([]);
  await page.getByRole("tab", { name: "Awards" }).click();
  await expect.poll(() => images.has("/images/awards/usaco-platinum-tree.webp")).toBe(true);
  await expect.poll(() => images.has("/media/research/f1-optimized-pressure.webp")).toBe(true);
  await page.locator("#skills").scrollIntoViewIfNeeded();
  await expect.poll(() => images.has("/images/skills.svg")).toBe(true);
});

test("the media revision caches recordings, images and the sprite without freezing old URLs", async ({ page, request }) => {
  await page.goto("/#skills");
  const sprite = page.locator("#skills use").first();
  await expect(sprite).toBeAttached();
  const revision = new URL((await sprite.getAttribute("href"))!, page.url()).search;
  expect(revision).toMatch(/^\?v=[a-f0-9]{12}$/);
  for (const file of ["/images/skills.svg", "/media/quantiv-preview-poster.jpg",
    "/media/embers-0.webp", "/images/awards/usaco-platinum-tree.webp", "/media/research/f1-optimized-pressure.webp"]) {
    const response = await request.head(file + revision);
    expect(response.ok()).toBe(true);
    expect(response.headers()["cache-control"]).toContain("immutable");
    expect((await request.head(file)).headers()["cache-control"]).not.toContain("immutable");
    expect((await request.head(file + "?v=old")).headers()["cache-control"]).not.toContain("immutable");
  }
  for (const kind of ["fdre", "quantiv"]) {
    const response = await request.get(`/media/${kind}-preview.mp4${revision}`, { headers: { Range: "bytes=0-31" } });
    expect(response.status()).toBe(206);
    expect(response.headers()["content-range"]).toMatch(/^bytes 0-31\//);
    expect(response.headers()["cache-control"]).toContain("immutable");
    expect(await response.body()).toHaveLength(32);
  }
});

test("tablet visitors get full publication figures only when they approach the papers", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  });
  const page = await context.newPage();
  const figures: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/\/(gcinf-model-architecture|f1-airfoil-pressure)\.png$/.test(path)) figures.push(path);
  });
  try {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(figures).toHaveLength(0);
    await expect(page.locator(".portfolio-panel[data-interactive]")).toHaveCount(0);
    const papers = page.locator("#writing");
    const height = (await papers.boundingBox())!.height;
    await papers.scrollIntoViewIfNeeded();
    await expect.poll(() => papers.locator("img").evaluateAll(images =>
      images.map(image => (image as HTMLImageElement).naturalWidth),
    )).toEqual([816, 935]);
    expect(figures).toHaveLength(2);
    expect((await papers.boundingBox())!.height).toBeCloseTo(height, 0);
  } finally {
    await context.close();
  }
});

test("publication originals remain visible with scripts disabled", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto("/#writing");
    const images = page.locator("#writing img");
    await expect(images).toHaveCount(2);
    await expect.poll(() => images.evaluateAll(elements =>
      elements.map(image => (image as HTMLImageElement).naturalWidth),
    )).toEqual([816, 935]);
  } finally {
    await context.close();
  }
});
