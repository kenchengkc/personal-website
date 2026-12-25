import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { site } from "../lib/site";

const portrait = readFileSync("public/images/profile-photo.jpg");

test("the portrait JPEG includes its end-of-image marker", () => {
  expect(portrait.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
});

for (const [path, width] of [["/", 1440], ["/", 390], ["/projects/quantiv", 320]] as const) {
  test(`the avatar shows the portrait despite a white image response, or KC if images are blocked at ${width}px`, async ({ browser }) => {
    const options = { javaScriptEnabled: false, deviceScaleFactor: 2, viewport: { width, height: 800 } };
    const page = await browser.newPage(options);
    await page.route(/profile-photo\.jpg/, route => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="white"/></svg>',
    }));
    await page.goto(path);
    const avatar = page.getByText("KC", { exact: true });
    const box = (await avatar.boundingBox())!;
    // Check only the interior so differences in rounding the circular edge don't count.
    const clip = { x: box.x + box.width / 4, y: box.y + box.height / 4, width: box.width / 2, height: box.height / 2 };
    const rendered = await page.screenshot({ clip });
    const reference = await page.screenshot({
      clip,
      style: `.profile-avatar > span { background-image: url("data:image/jpeg;base64,${portrait.toString("base64")}") !important; }`,
    });
    expect(rendered.equals(reference), "the visible image should match the checked-in photo").toBe(true);
    // Firefox can paint both the portrait and the reference white for a truncated JPEG.
    const blank = await page.screenshot({ clip, style: ".profile-avatar > span { background: white !important; }" });
    expect(rendered.equals(blank), "the portrait should not be a white circle").toBe(false);
    await page.close();

    const blocked = await browser.newPage(options);
    await blocked.route(url => url.pathname === path, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": "img-src 'none'" } });
    });
    await blocked.goto(path);
    const initials = blocked.getByText("KC", { exact: true });
    expect(await initials.boundingBox()).toEqual(box);
    const fallback = await blocked.screenshot({ clip });
    // Text can be present in the DOM but completely obscured by an opaque layer.
    const withoutText = await blocked.screenshot({ clip, style: ".profile-avatar { color: transparent !important; }" });
    expect(fallback.equals(withoutText), "KC should be painted when images are blocked").toBe(false);
    await blocked.close();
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
  const concepts = skills.locator(".skill-row").filter({ hasText: "ML Infrastructure" })
    .locator(".skill-item:visible").filter({ hasText: /Distributed Systems|GPU Profiling/ });
  for (const width of [1440, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(items).toHaveCount(40);
    await expect(concepts).toHaveText(["Distributed Systems", "GPU Profiling"]);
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
    await expect(items).toHaveCount(40);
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
