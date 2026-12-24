import { expect, test } from "@playwright/test";
import { site } from "../lib/site";

for (const [path, width] of [["/", 1440], ["/projects/quantiv", 320]] as const) {
  test(`the profile portrait falls back to KC without shifting the header at ${width}px`, async ({ browser }) => {
    // Use separate caches so WebKit cannot reuse a previous photo or failed request.
    async function capture(blockPhoto: boolean) {
      const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width, height: 800 } });
      if (blockPhoto) await page.route(/profile-photo\.jpg/, route => route.abort());
      await page.goto(path);
      const avatar = page.getByText("KC", { exact: true });
      await expect(avatar).toBeVisible();
      const pixels = await avatar.screenshot();
      const box = await avatar.boundingBox();
      await page.close();
      return { pixels, box };
    }

    const initials = await capture(true);
    const portrait = await capture(false);
    expect(portrait.box).toEqual(initials.box);
    expect(portrait.pixels.equals(initials.pixels)).toBe(false);
  });
}

test("the skill logos render from one shared SVG", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/images/skills")) requests.push(pathname);
  });
  await page.goto("/#skills");
  const logos = page.locator("#skills .skill-logo use");
  expect(await logos.count()).toBeGreaterThan(0);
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
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(items).toHaveCount(38);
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
    await expect(items).toHaveCount(38);
  }
});

test("ML and data skills fit their desktop and mobile layouts", async ({ page }) => {
  await page.goto("/#skills");
  await page.getByRole("button", { name: "Show all 54" }).click();
  await page.evaluate(() => document.fonts.ready);
  const groups = page.locator(".skill-row").filter({ hasText: /ML Infrastructure|Data \+ Retrieval|Machine Learning/ });
  const machineLearning = groups.filter({ hasText: "Machine Learning" });
  for (const skill of ["LightGBM", "XGBoost"]) {
    const logo = machineLearning.locator(".skill-item").filter({ hasText: skill }).locator("use");
    await expect(logo).toHaveAttribute("href", `/images/skills.svg#${skill.toLowerCase()}`);
  }
  for (const [width, maxLines] of [[1440, 2], [1280, 2], [1240, 2], [1152, 2], [1024, 2], [720, 2], [390, 5], [320, 6]]) {
    await page.setViewportSize({ width, height: 1000 });
    const [infraLines, dataLines, mlLines] = await groups.evaluateAll(rows => rows.map(row =>
      new Set(Array.from(row.querySelectorAll<HTMLElement>(".skill-item"), item => item.offsetTop)).size,
    ));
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
    expect(preloads).toHaveLength(2);
    expect(fonts).toHaveLength(2);
    expect(new Set(fonts.map(url => new URL(url).pathname)).size).toBe(2);
    expect(fonts.toSorted()).toEqual(preloads.toSorted());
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
