import { expect, test, type Page } from "@playwright/test";
import { featuredProjects, otherWork } from "../data/portfolio";

const categories = [
  { name: "Work", id: "portfolio-work", hash: "work", count: 6 },
  { name: "Research", id: "research", hash: "research", count: 4 },
  { name: "Awards", id: "awards", hash: "awards", count: 3 },
] as const;

// Category navigation scrolls on the next frame, after the selected tab changes.
async function waitForGalleryNavigation(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

async function openReadyGallery(page: Page) {
  await page.goto("/#work");
  await page.evaluate(() => document.fonts.ready);
  // A changed category proves hydration has completed; fonts alone do not.
  const research = page.getByRole("tab", { name: "Research", exact: true });
  await research.click();
  await expect(research).toHaveAttribute("aria-selected", "true");
  const work = page.getByRole("tab", { name: "Work", exact: true });
  await work.click();
  await expect(work).toHaveAttribute("aria-selected", "true");
  await waitForGalleryNavigation(page);
}

test("gallery categories support keyboard activation, deep links, reload, and browser history", async ({ page }) => {
  await page.goto("/#research");
  await expect(page.getByRole("tab", { name: "Research", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#research")).toBeVisible();
  await expect(page.locator("#portfolio-work")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("tab", { name: "Research", exact: true })).toHaveAttribute("aria-selected", "true");

  const awards = page.getByRole("tab", { name: "Awards", exact: true });
  await awards.focus();
  await awards.press("Enter");
  await expect(page).toHaveURL(/#awards$/);
  await expect(awards).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#research")).toBeHidden();
  await expect(page.locator("#awards")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#research$/);
  await expect(page.locator("#research")).toBeVisible();
  await expect(page.locator("#awards")).toBeHidden();
  await page.goForward();
  await expect(page.locator("#awards")).toBeVisible();
  await page.getByRole("tab", { name: "Work", exact: true }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator("#portfolio-work")).toBeVisible();

  await page.goto("/");
  await page.getByRole("tab", { name: "Research", exact: true }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("tab", { name: "Work", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#portfolio-work")).toBeVisible();
});

test("gallery anchors leave modified clicks to the browser", async ({ page }) => {
  await page.goto("/#work");
  await page.locator("#work[data-prepared]").waitFor();
  const research = page.getByRole("tab", { name: "Research", exact: true });
  const prevented = await research.evaluate(tab => {
    // Check the site's handling before cancelling the browser's new tab or download.
    const results: boolean[] = [];
    for (const modifier of ["metaKey", "ctrlKey", "shiftKey", "altKey"]) {
      window.addEventListener("click", event => {
        results.push(event.defaultPrevented);
        event.preventDefault();
      }, { once: true });
      tab.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, [modifier]: true }));
    }
    return results;
  });
  expect(prevented).toEqual([false, false, false, false]);
  await expect(page).toHaveURL(/#work$/);
  await expect(research).toHaveAttribute("aria-selected", "false");
});

test("tabbing into a newly selected gallery keeps focus on the first preview", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto("/#work");
  await page.locator("#work[data-prepared]").waitFor();
  await page.clock.pauseAt(60_000);
  await page.getByRole("tab", { name: "Research" }).click();
  await page.keyboard.press("Tab");
  const expand = page.getByRole("button", { name: "Expand Creative Machines Lab preview" });
  await expect(expand).toBeFocused();
  await page.clock.runFor(16);
  await expect(expand).toBeFocused();
});

test("category switcher stays within the gallery and exposes readable counts at every screen size", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await openReadyGallery(page);
    const navigation = page.locator(".portfolio-navigation");
    for (const category of categories) {
      const tab = page.getByRole("tab", { name: category.name, exact: true });
      await expect(tab.locator(".portfolio-tab-count")).toHaveText(String(category.count));
      await expect(tab.locator(".portfolio-tab-count")).toBeVisible();
      const box = (await tab.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    }

    await page.locator("#work").evaluate(gallery => window.scrollTo({
      top: gallery.getBoundingClientRect().top + window.scrollY + 240,
      behavior: "instant",
    }));
    await expect.poll(() => navigation.evaluate(node => Math.abs(node.getBoundingClientRect().top))).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollBy({ top: 180, behavior: "instant" }));
    await expect.poll(() => navigation.evaluate(node => Math.abs(node.getBoundingClientRect().top))).toBeLessThanOrEqual(1);

    await page.locator("#work").evaluate(gallery => window.scrollTo({
      top: gallery.getBoundingClientRect().bottom + window.scrollY + 32,
      behavior: "instant",
    }));
    await expect.poll(() => navigation.evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  }
});

test("clicking the active tab returns to the gallery top without adding history", async ({ page }) => {
  const gallery = page.locator("#work");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.locator("#work[data-prepared]").waitFor();
    for (const category of categories) {
      const tab = page.getByRole("tab", { name: category.name, exact: true });
      if (category.name !== "Work") await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await waitForGalleryNavigation(page);
      await page.locator(`#${category.id} .portfolio-entry`).last().evaluate(entry =>
        entry.scrollIntoView({ block: "start", behavior: "instant" }),
      );
      await expect.poll(() => gallery.evaluate(node => node.getBoundingClientRect().top)).toBeLessThan(-200);
      const historyLength = await page.evaluate(() => history.length);
      await tab.click();
      await expect.poll(() => gallery.evaluate(node => Math.abs(node.getBoundingClientRect().top))).toBeLessThanOrEqual(1);
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(tab).toBeFocused();
      expect(await page.evaluate(() => history.length)).toBe(historyLength);
    }
  }
});

test("switching pinned tabs returns to the gallery top on desktop and mobile", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const gallery = page.locator("#work");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await openReadyGallery(page);
    for (const input of ["pointer", "keyboard"] as const) {
      for (const category of [categories[1], categories[2], categories[0]]) {
        await gallery.evaluate(node => window.scrollTo({
          top: node.getBoundingClientRect().top + window.scrollY + 420,
          behavior: "instant",
        }));
        await expect.poll(() => gallery.evaluate(node => node.getBoundingClientRect().top)).toBeLessThan(-200);
        const tab = page.getByRole("tab", { name: category.name, exact: true });
        if (input === "pointer") await tab.click();
        else await page.getByRole("tab", { selected: true }).press("ArrowRight");
        await expect(page).toHaveURL(new RegExp(`#${category.hash}$`));
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(page.locator(`#${category.id}`)).toBeVisible();
        await waitForGalleryNavigation(page);
        await expect(tab).toBeFocused();
        const selected = (await tab.boundingBox())!;
        const pill = (await page.locator(".portfolio-tab-pill").boundingBox())!;
        for (const key of ["x", "y", "width", "height"] as const) {
          expect(Math.abs(pill[key] - selected[key])).toBeLessThan(1);
        }
        const top = (await gallery.boundingBox())!.y;
        expect(Math.abs(top), `${input} switch to ${category.name} at ${width}px`).toBeLessThanOrEqual(1);
        const first = page.locator(`#${category.id} .portfolio-entry`).first();
        const nav = (await page.locator(".portfolio-navigation").boundingBox())!;
        expect((await first.boundingBox())!.y).toBeGreaterThanOrEqual(nav.y + nav.height - 1);
        await expect(first).toBeInViewport();
      }
    }
  }
});

for (const width of [1440, 390]) {
  test(`switching from MLflow to Research shows CML and Back returns to MLflow at ${width}px`, async ({ browser }) => {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile });
    await page.goto("/#work");
    await page.locator("#work[data-prepared]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const work = page.locator('[data-project="mlflow"]');
    await work.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const before = await page.evaluate(() => window.scrollY);
    const research = page.getByRole("tab", { name: "Research" });
    if (mobile) await research.tap();
    else await research.click();
    await expect(page.locator('[data-project="cml"]')).toBeInViewport({ ratio: .9 });
    await page.goBack();
    await expect(work).toBeInViewport({ ratio: .9 });
    await expect.poll(() => page.evaluate(y => Math.abs(window.scrollY - y), before)).toBeLessThanOrEqual(1);
    await page.goForward();
    await expect(page.locator('[data-project="cml"]')).toBeInViewport({ ratio: .9 });
    await page.close();
  });
}

test("Back after rotating a phone lands in the gallery instead of reusing the portrait offset", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("#work[data-prepared]").waitFor();
  await page.locator('[data-project="embers"]').evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.getByRole("tab", { name: "Research" }).click();
  await expect(page.locator('[data-project="cml"]')).toBeInViewport();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goBack();
  await expect(page.locator('[data-project="amazon"]')).toBeInViewport();
});

test("switching from the end of Work keeps the tabs and the shorter Awards gallery in view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await openReadyGallery(page);
    await page.locator("#work").evaluate(gallery => window.scrollTo({
      top: window.scrollY + gallery.getBoundingClientRect().bottom - 360,
      behavior: "instant",
    }));
    const awards = page.getByRole("tab", { name: "Awards", exact: true });
    await expect(awards).toBeInViewport();
    await awards.click();
    await expect(awards).toBeFocused();
    await expect(awards).toBeInViewport();
    await expect(page.locator("#awards .portfolio-entry").first()).toBeInViewport();
  }
});

test("every experience, research project, and award has accessible, loaded artwork", async ({ page }) => {
  await page.goto("/");
  for (const category of categories) {
    await page.getByRole("tab", { name: category.name, exact: true }).click();
    const entries = page.locator(`#${category.id} .portfolio-entry`);
    await expect(entries).toHaveCount(category.count);
    for (const entry of await entries.all()) {
      await entry.scrollIntoViewIfNeeded();
      const artwork = entry.locator(".project-artwork");
      await expect(artwork).toBeVisible();
      await expect(artwork.getByRole("img").or(artwork.getByRole("figure")).first()).toHaveAccessibleName(/\S/);
      await expect.poll(() => artwork.locator("img").evaluateAll(images => images.every(image => {
        const img = image as HTMLImageElement;
        return img.complete && img.naturalWidth > 0;
      }))).toBe(true);
    }
  }
});

test("expanded gallery entries retain the full project evidence and original links", async ({ page }) => {
  await page.goto("/#work");
  for (const project of featuredProjects) {
    const entry = page.locator(`.portfolio-entry[data-project="${project.demo}"]`);
    const details = entry.locator(".portfolio-details");
    await details.locator(":scope > summary").click();
    await expect(details).toContainText(project.summary);
    await expect(details.getByText(project.highlight, { exact: true })).toBeVisible();
    const action = details.getByRole("link", { name: project.action.label, exact: true });
    await expect(action).toHaveAttribute("href", project.action.href);
    const notes = details.locator(".portfolio-notes");
    const disclosure = details.getByText(project.detailsLabel, { exact: true });
    await expect(notes).toBeHidden();
    await disclosure.press("Enter");
    await expect(notes).toBeVisible();
    await expect(notes).toContainText(project.stack);
    for (const paragraph of project.details) await expect(notes).toContainText(paragraph);
    for (const { href, label } of project.sources ?? []) {
      await expect(details.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await disclosure.click();
    await expect(notes).toBeHidden();
    await expect(action).toBeVisible();
    await details.locator(":scope > summary").click();
  }

  for (const category of ["Research", "Awards"]) {
    await page.getByRole("tab", { name: category, exact: true }).click();
    const panel = page.locator(category === "Research" ? "#research" : "#awards");
    const items = category === "Research" ? otherWork.slice(0, 4) : otherWork.slice(4);
    for (const item of items) {
      const details = panel.locator(".portfolio-entry").filter({ has: page.getByRole("heading", { name: item.title, exact: true }) }).locator(".portfolio-details");
      if (item.date) {
        await expect(details.locator("summary .portfolio-meta")).toHaveText([item.meta, item.date]);
      }
      await details.locator(":scope > summary").click();
      await expect(details).toContainText(item.detail);
      if (item.href) await expect(details.locator(`a[href="${item.href}"]`)).toBeVisible();
      await details.locator(":scope > summary").click();
    }
  }
  await expect(page.locator('#writing a[href="https://ieeexplore.ieee.org/abstract/document/10422188"]')).toBeAttached();
  await expect(page.locator('#writing a[href*="researchgate.net/publication/371141171"]')).toBeAttached();
});

test("an expanded entry keeps its role and date under the title and lists its metrics", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/#work");
    await page.evaluate(() => document.fonts.ready);
    for (const project of featuredProjects) {
      const details = page.locator(`.portfolio-entry[data-project="${project.demo}"] .portfolio-details`);
      const closed = await details.locator("summary .portfolio-meta").first().evaluate(node => node.getBoundingClientRect().top - node.closest("summary")!.getBoundingClientRect().top);
      await details.locator(":scope > summary").click();
      await expect(details.locator(".portfolio-description")).toBeVisible();
      const layout = await details.evaluate(node => {
        const box = (selector: string) => node.querySelector(selector)!.getBoundingClientRect();
        const summary = box("summary"), title = box("summary h3"), role = box("summary .portfolio-meta"), date = box("summary .portfolio-date");
        const toggle = box("summary .portfolio-more"), description = box(".portfolio-description");
        return {
          roleOffset: role.top - summary.top,
          roleFollowsTitle: role.top >= title.bottom && role.top - title.bottom < 12,
          dateFollowsRole: date.top >= role.bottom && date.top - role.bottom < 12,
          detailsFollowDate: description.top >= date.bottom,
          toggleBesideTitle: toggle.left >= title.right - 1 && toggle.top < title.bottom && toggle.bottom > title.top,
        };
      });
      expect(layout.roleOffset, `${project.name} role moved when opened at ${width}px`).toBeCloseTo(closed, 1);
      expect(layout).toMatchObject({ roleFollowsTitle: true, dateFollowsRole: true, detailsFollowDate: true, toggleBesideTitle: true });
      const metrics = details.getByRole("list", { name: `${project.name} metrics`, exact: true }).getByRole("listitem");
      await expect(metrics).toHaveText(project.metrics.map(metric => `${metric.value} ${metric.label}`));
      await details.locator(":scope > summary").click();
    }
  }
});

test("expanding Need for Speed keeps Best Paper anchored in the other award column", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 1024, 768, 721]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/#awards");
    await expect(page.locator("#awards")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const speed = page.locator('.award-entry[data-project="speed"]');
    const bestPaper = page.locator('.award-entry[data-project="cvrp"]');
    const top = () => bestPaper.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
    const before = await top();
    expect(await page.locator("#awards").evaluate(panel => {
      const speed = panel.querySelector('[data-project="speed"]')!.getBoundingClientRect();
      const bestPaper = panel.querySelector('[data-project="cvrp"]')!.getBoundingClientRect();
      return speed.top - bestPaper.top;
    })).toBeCloseTo(0, 1);

    await speed.locator("summary").click();
    await expect(speed.getByRole("link", { name: "Read the paper" })).toBeVisible();
    expect(await top(), `Best Paper moved when Need for Speed opened at ${width}px`).toBeCloseTo(before, 1);
    await speed.locator("summary").click();
    expect(await top()).toBeCloseTo(before, 1);

    const bounds = await page.locator("#awards").evaluate(panel => {
      const first = panel.querySelector('[data-project="usaco"]')!.getBoundingClientRect();
      const third = panel.querySelector('[data-project="cvrp"]')!.getBoundingClientRect();
      return { gap: third.top - first.bottom, containsLast: panel.getBoundingClientRect().bottom >= third.bottom };
    });
    expect(bounds.gap).toBeCloseTo(32, 1);
    expect(bounds.containsLast).toBe(true);
  }
});

test("award expansion preserves the single-column order without overlap on phones", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [720, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/#awards");
    const speed = page.locator('.award-entry[data-project="speed"]');
    await speed.locator("summary").click();
    const layout = await page.locator("#awards").evaluate(panel => {
      const entries = [...panel.querySelectorAll<HTMLElement>(".award-entry")];
      const boxes = entries.map(entry => entry.getBoundingClientRect());
      return {
        order: entries.map(entry => entry.dataset.project),
        separated: boxes.slice(1).every((box, index) => box.top >= boxes[index].bottom + 23),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(layout).toEqual({ order: ["usaco", "speed", "cvrp"], separated: true, overflow: false });
  }
});

test("each featured project has one visual with no duplicate walkthrough", async ({ page }) => {
  await page.goto("/#work");
  for (const project of featuredProjects) {
    const entry = page.locator(`.portfolio-entry[data-project="${project.demo}"]`);
    const recorded = project.demo === "quantiv" || project.demo === "fdre";
    await entry.locator('.project-artwork').scrollIntoViewIfNeeded();
    await expect(entry.locator('.product-browser-preview')).toHaveCount(recorded ? 1 : 0);
    await expect(entry.locator('.amazon-artifact, .animated-artwork')).toHaveCount(recorded || project.demo === "mlflow" || project.demo === "revision-index" ? 0 : 1);
    await expect(entry.locator('.mlflow-preview')).toHaveCount(project.demo === "mlflow" ? 1 : 0);
    await entry.locator('.portfolio-details > summary').click();
    await expect(entry.getByText('Interactive walkthrough', { exact: true })).toHaveCount(0);
    await expect(entry.locator('.amazon-artifact, .animated-artwork, .product-browser-preview, .mlflow-preview, .revision-preview')).toHaveCount(1);
    await entry.locator('.portfolio-details > summary').click();
  }
});

test("MLflow keeps its explanation below the replay and matches the filing search window height", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openReadyGallery(page);
  const entry = page.locator('[data-project="mlflow"]');
  const frame = entry.locator(".artwork-window-dialog");
  const filingFrame = page.locator('[data-project="fdre"] .product-browser-preview');
  const content = frame.locator(".artwork-window-content");
  const details = entry.locator(".portfolio-details");
  const fileOutlines = content.locator(".mlflow-plan svg g > path:first-child");
  async function expectUndistortedFiles() {
    const scales = await fileOutlines.evaluateAll((paths: SVGPathElement[]) => paths.map(path => {
      const drawn = path.getBBox();
      const shown = path.getBoundingClientRect();
      return (shown.width / drawn.width) / (shown.height / drawn.height);
    }));
    expect(scales.length).toBeGreaterThan(0);
    for (const scale of scales) expect(scale).toBeCloseTo(1, 2);
  }

  for (const name of ["Original search", "Faster search"]) {
    const search = content.getByRole("group", { name, exact: true });
    await expect(search).toHaveAttribute("data-state", "complete");
    await expect(search).toHaveAttribute("data-scan-phase", "done");
    await expect(search.locator(".mlflow-plan")).toBeVisible();
    await expect(search.locator("[data-trace-id]")).toHaveCount(100);
  }
  await expect(content.getByRole("group", { name: "Original search", exact: true })).toContainText("853,678");
  await expect(content.getByRole("group", { name: "Faster search", exact: true })).toContainText("36,191");

  for (const width of [1440, 1024, 721, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const mlflow = (await frame.boundingBox())!;
    const filing = (await filingFrame.boundingBox())!;
    expect(Math.abs(mlflow.height - filing.height), `window heights at ${width}px`).toBeLessThanOrEqual(1);
    if (width > 720) {
      const tops = await page.getByRole("tabpanel", { name: "Work" }).locator(".project-artwork").evaluateAll(
        elements => elements.map(el => el.getBoundingClientRect().top),
      );
      expect(tops).toHaveLength(featuredProjects.length);
      for (let i = 1; i < tops.length; i += 2) {
        expect(Math.abs(tops[i] - tops[i - 1]), `row ${(i + 1) / 2} at ${width}px`).toBeLessThanOrEqual(1);
      }
    }

    await expect(content.locator("p:visible")).toHaveCount(0);
    await frame.getByRole("button", { name: "Expand MLflow preview" }).click();
    await expect(page.locator("dialog:modal .mlflow-preview")).toBeVisible();
    await expect(content.locator("p:visible")).toHaveCount(0);
    expect(await frame.evaluate(dialog => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1);
    await expectUndistortedFiles();
    await page.keyboard.press("Escape");
    await expect(frame.getByRole("button", { name: "Expand MLflow preview" })).toBeFocused();
    expect((await frame.boundingBox())!.height).toBeCloseTo(mlflow.height, 1);
    await expectUndistortedFiles();
  }

  await details.locator(":scope > summary").click();
  const description = details.locator(".portfolio-description");
  await expect(description).toBeVisible();
  await expect(description).toContainText(/1\.32\s*(s|seconds)\b/);
  await expect(description).toContainText(/285\s*(ms|milliseconds)\b/);
  await description.getByText("Method and sources").click();
  await expect(description).toContainText(/4\.7%?\s*(–|-|to)\s*11\.5%/);
  await expect(description.getByRole("link", { name: "View timing chart" })).toHaveAttribute("href", "/media/research/mlflow-query-latency.png");
});

test("MLflow scans individual traces or filters in bulk before returning the same ordered batch", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/");
  // Load the controls without starting the replay before the clock is paused.
  await page.locator("#work[data-prepared] #gallery-tab-work").evaluate(tab => (tab as HTMLElement).focus({ preventScroll: true }));
  await page.locator("#portfolio-work[data-interactive]").waitFor();
  const replay = page.locator(".mlflow-preview");
  const original = replay.getByRole("group", { name: "Original search", exact: true });
  const faster = replay.getByRole("group", { name: "Faster search", exact: true });
  await expect(replay.getByRole("button", { name: "Pause benchmark" })).toBeAttached();
  await page.clock.pauseAt(new Date("2026-01-01T12:05:00Z"));
  await replay.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  // The browser reports visibility independently of Playwright's clock.
  const elapsed = original.locator(".mlflow-time");
  await expect.poll(async () => {
    await page.clock.runFor(64);
    return parseFloat(await elapsed.innerText());
  }).toBeGreaterThan(0);
  await expect(original).toHaveAttribute("data-scan-phase", "individual");
  await expect(faster).toHaveAttribute("data-scan-phase", "probe");
  await expect(faster.locator(".mlflow-plan")).toContainText("200");
  await expect(faster.locator("[data-trace-id]")).toHaveCount(0);
  const scan = original.locator(".mlflow-plan");
  const firstScan = await scan.innerHTML();
  await page.clock.fastForward(1200);
  await expect(faster).toHaveAttribute("data-scan-phase", "bulk");
  await expect(faster.locator(".mlflow-plan")).toContainText("0 of 200 pass");
  await expect(faster.locator("[data-trace-id]")).toHaveCount(0);
  await expect.poll(() => scan.innerHTML()).not.toBe(firstScan);
  await replay.getByRole("button", { name: "Pause benchmark" }).click();
  const pausedTime = await elapsed.innerText();
  const pausedScans = await replay.locator(".mlflow-plan").evaluateAll(nodes => nodes.map(node => node.innerHTML));
  await page.clock.fastForward(3000);
  expect(await replay.locator(".mlflow-plan").evaluateAll(nodes => nodes.map(node => node.innerHTML))).toEqual(pausedScans);
  await expect(elapsed).toHaveText(pausedTime);
  await replay.getByRole("button", { name: "Resume benchmark" }).click();
  await page.clock.fastForward(2000);
  await expect(faster).toHaveAttribute("data-scan-phase", "done");
  await expect(original).toHaveAttribute("data-scan-phase", "individual");
  await page.clock.fastForward(10000);
  await expect(original).toHaveAttribute("data-scan-phase", "done");

  const ids = (marks: Element[]) => marks.map(mark => mark.getAttribute("data-trace-id"));
  const originalBatch = await original.locator("[data-trace-id]").evaluateAll(ids);
  expect(originalBatch).toHaveLength(100);
  expect(new Set(originalBatch).size).toBe(100);
  expect(await faster.locator("[data-trace-id]").evaluateAll(ids)).toEqual(originalBatch);
  const inspect = replay.getByRole("slider", { name: "Compare trace IDs" });
  await inspect.focus();
  await inspect.press("End");
  for (const lane of [original, faster]) {
    await expect(lane.locator(".mlflow-cell.is-selected")).toHaveAttribute("data-trace-id", "tr-00000000000000000000000000010cfd");
    await expect(lane.locator(".mlflow-id code")).toHaveText("…10cfd");
  }

  await replay.getByRole("button", { name: "Replay benchmark" }).click();
  await expect(inspect).toHaveValue("1");
  await expect(original).toHaveAttribute("data-scan-phase", "individual");
  await expect(faster).toHaveAttribute("data-scan-phase", "probe");
  await expect(replay.locator("[data-trace-id]")).toHaveCount(0);
});

test("MLflow compares the same failed archive across eight download attempts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openReadyGallery(page);
  const replay = page.locator(".mlflow-preview");
  await replay.getByRole("button", { name: "Retries", exact: true }).click();
  const whole = replay.getByRole("group", { name: "Retry whole batch" });
  const single = replay.getByRole("group", { name: "Retry failed trace" });
  await expect(whole).toContainText("80 downloads");
  await expect(whole).toContainText("0 returned");
  await expect(single).toContainText("17 downloads");
  await expect(single).toContainText("9 returned");
  const attempt = replay.getByRole("slider", { name: "Download attempt" });
  await attempt.press("Home");
  await expect(whole).toContainText("10 downloads");
  await expect(single).toContainText("10 downloads");
  await attempt.press("ArrowRight");
  await expect(whole).toContainText("20 downloads");
  await expect(single).toContainText("11 downloads");
  await replay.getByRole("button", { name: "Search", exact: true }).click();
  await expect(replay.getByRole("slider", { name: "Compare trace IDs" })).toBeVisible();
});

test("an Amazon configuration push plays on demand and pauses in a hidden category", async ({ page }) => {
  await page.goto("/#work");
  await page.locator('[data-artwork="amazon"]').scrollIntoViewIfNeeded();
  const artwork = page.locator('[data-artwork="amazon"] .amazon-artifact');
  await artwork.scrollIntoViewIfNeeded();
  await artwork.getByRole("button", { name: "Click to push version 42", exact: true }).click();
  await expect(artwork).toHaveAttribute("data-running", "true");
  await expect(artwork).toHaveAttribute("data-phase", "delivering", { timeout: 6500 });
  await artwork.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(artwork).toHaveAttribute("data-running", "false");
  const status = await artwork.getByRole("status").textContent();
  await page.waitForTimeout(350);
  await expect(artwork.getByRole("status")).toHaveText(status!);
  await expect.poll(() => artwork.evaluate(node => node.getAnimations({ subtree: true }).filter(animation => animation.playState === "running").length)).toBe(0);
  await artwork.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(artwork).toHaveAttribute("data-running", "true");
  await page.getByRole("tab", { name: "Research", exact: true }).click();
  await expect(artwork).toHaveAttribute("data-running", "false");
});

test("interactive research figures distinguish examples from measured results and link the originals", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#research");
  const wasserstein = page.locator('[data-artwork="wasserstein"]');
  await expect(wasserstein.getByRole("link")).toHaveAttribute("href", "/media/research/wasserstein-cross-asset-comparison.png");
  await expect(wasserstein).toContainText("600 five-session forecasts");
  await expect(wasserstein).toContainText("no advantage over four simpler baselines");
  await expect(wasserstein.getByRole("img")).toContainText("97.53%");
  await wasserstein.getByRole("button", { name: "Returns", exact: true }).click();
  const scale = wasserstein.getByRole("slider");
  await expect(scale).toHaveValue("2");
  await scale.press("Home");
  await expect(wasserstein.getByRole("img")).toHaveAccessibleName(/1.0 times/);
  await scale.press("End");
  await wasserstein.getByRole("button", { name: "Rescale" }).click();
  await expect(scale).toHaveValue("1");

  const aster = page.locator('[data-artwork="aster"]');
  await expect(aster).toContainText("100 independent audit evaluations");
  await expect(aster.getByRole("link", { name: /full-budget allocation/ })).toHaveAttribute("href", "/media/research/aster-full-budget.svg");
  await expect(aster.getByRole("link", { name: /replication-race allocation/ })).toHaveAttribute("href", "/media/research/aster-replication-race.svg");
  await aster.getByRole("button", { name: "Screen", exact: true }).click();
  await expect(aster.locator(".allocation span")).toHaveText(["48", "48"]);
  await aster.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(aster.locator(".allocation span")).toHaveText(["432", "72"]);
  await expect(aster.getByRole("img").last()).toHaveAccessibleName(/00 gets 27, the others get 3/);

  const gcinf = page.locator('[data-artwork="gcinf"]');
  await expect(gcinf.getByRole("link")).toHaveAttribute("href", "/media/research/gcinf-model-architecture.png");
  await gcinf.getByRole("button", { name: "Traffic", exact: true }).click();
  await expect(gcinf.locator(".traffic-car")).toHaveCount(10);
  await gcinf.getByRole("button", { name: "Model", exact: true }).click();
  await expect(gcinf.getByRole("img")).toHaveAttribute("src", /^\/media\/research\/gcinf-model-architecture\.png\?v=[a-f0-9]{12}$/);
  await gcinf.getByRole("button", { name: "Results", exact: true }).click();
  for (const [minutes, value] of [[15, "0.1219"], [30, "0.1464"], [45, "0.1844"]]) {
    await gcinf.getByRole("button", { name: `${minutes} min` }).click();
    await expect(gcinf.getByRole("img")).toHaveAccessibleName(new RegExp(`At ${minutes} minutes, GC-INF error ${value}`));
  }
  for (const artwork of [wasserstein, aster, gcinf]) {
    await expect(artwork.locator(".animated-artwork")).toHaveAttribute("data-running", "false");
    expect(await artwork.evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
  }
  const cml = page.locator('.portfolio-entry[data-project="cml"]');
  await cml.locator('.portfolio-details > summary').click();
  const details = cml.locator(".portfolio-details");
  await expect(details).toContainText(/deception detector/i);
  await expect(details).toContainText(/final token/i);
  await expect(details).toContainText(/Llama and Qwen/i);
  await expect(cml.locator('.animated-artwork')).toBeVisible();
  await expect(page.locator('#research .animated-artwork')).toHaveCount(4);

  await page.getByRole("tab", { name: "Awards", exact: true }).click();
  await expect(page.locator('#awards .portfolio-entry')).toHaveCount(3);
  await expect(page.locator('#awards')).not.toContainText('Egleston');
  const scholar = page.locator('#columbia .columbia-scholar-title');
  await expect(scholar).toHaveText('Egleston Scholar');
  expect(await scholar.evaluate(node => parseInt(getComputedStyle(node).fontWeight))).toBe(700);
  expect(await scholar.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(22);
  const logo = page.locator('.artwork-usaco-logo');
  expect((await logo.boundingBox())!.width).toBeGreaterThan(200);
});

test("research panes keep a single typeface through all steps including plots and controls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#research");
  await expect(page.locator("#research .animated-artwork")).toHaveCount(4);
  for (const pane of await page.locator("#research .artwork-window-dialog").all()) {
    const steps = pane.getByRole("group", { name: "Animation steps" });
    for (const step of await steps.getByRole("button").all()) {
      await step.click();
      const style = await pane.evaluate(panel => {
        const labels = [...panel.querySelectorAll("*")].filter(element =>
          element.getBoundingClientRect().width && [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()));
        const styles = labels.map(element => getComputedStyle(element));
        return {
          typefaces: [...new Set(styles.map(style => style.fontFamily))],
          weights: [...new Set(styles.map(style => style.fontWeight))],
          clipped: labels.some(label => label.scrollWidth > label.clientWidth + 1),
        };
      });
      expect(style.typefaces).toHaveLength(1);
      expect(style.weights.length).toBeLessThanOrEqual(2);
      expect(style.clipped).toBe(false);
    }
  }
});

test("research previews share the window frame and align each row in two columns", async ({ page }) => {
  for (const width of [1440, 1024, 768, 721]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/#research");
    await expect(page.locator("#research")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.locator("#research").evaluate(panel => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      pairedPlots: [...panel.querySelectorAll(".allocations > .allocation")].map(plot => plot.getBoundingClientRect().top),
      entries: [...panel.querySelectorAll<HTMLElement>(".portfolio-entry")].map(entry => {
        const artwork = entry.querySelector(".project-artwork")!.getBoundingClientRect();
        const frame = entry.querySelector(".artwork-window-dialog")!;
        const title = entry.querySelector(".product-browser-domain")!;
        return {
          project: entry.dataset.project,
          lights: frame.querySelectorAll(".product-browser-titlebar .product-browser-light").length,
          titleFits: title.textContent !== "" && title.scrollWidth <= title.clientWidth,
          figureFits: [...frame.querySelectorAll(".research-figure-link")].every(label => label.getBoundingClientRect().right <= frame.getBoundingClientRect().right),
          top: artwork.top, bottom: artwork.bottom, frameBottom: frame.getBoundingClientRect().bottom,
          heading: entry.querySelector(".portfolio-details h3")!.getBoundingClientRect().top,
        };
      }),
    }));
    expect(layout.overflow).toBe(false);
    // Aster's paired plots stay side by side, so a tablet row is not twice its neighbor's height.
    expect(layout.pairedPlots).toHaveLength(2);
    expect(layout.pairedPlots[1]).toBeCloseTo(layout.pairedPlots[0], 0);
    expect(layout.entries.map(entry => entry.project)).toEqual(["cml", "wasserstein", "aster", "gcinf"]);
    for (const entry of layout.entries) {
      expect(entry, `${entry.project} window at ${width}px`).toMatchObject({ lights: 3, titleFits: true, figureFits: true });
      // The frame fills its row, so no window ends above the neighbor beside it.
      expect(entry.frameBottom).toBeCloseTo(entry.bottom, 0);
    }
    for (const [left, right] of [[layout.entries[0], layout.entries[1]], [layout.entries[2], layout.entries[3]]]) {
      expect(right.top, `${right.project} top at ${width}px`).toBeCloseTo(left.top, 0);
      expect(right.bottom, `${right.project} height at ${width}px`).toBeCloseTo(left.bottom, 0);
      expect(right.heading, `${right.project} title at ${width}px`).toBeCloseTo(left.heading, 0);
    }
  }
});

test("gallery fits compact screens and remains still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const category of categories) {
      await page.getByRole("tab", { name: category.name, exact: true }).click();
      const panel = page.locator(`#${category.id}`);
      if (category.name === "Work") {
        await expect(panel.locator(".amazon-pane"), `Amazon diagram after resize to ${width}px`).toBeVisible();
      }
      await expect.poll(() => panel.evaluate(node => ({
        pageOverflow: document.documentElement.scrollWidth > innerWidth,
        panelOverflow: node.scrollWidth > node.clientWidth + 1,
        running: node.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.playState === "running").length,
      }))).toEqual({ pageOverflow: false, panelOverflow: false, running: 0 });
      for (const artwork of await panel.locator(".project-artwork").all()) {
        const button = artwork.locator('button:not([aria-haspopup="dialog"])').first();
        if (await button.count() && await button.isVisible() && await button.isEnabled()) await button.click();
        await expect.poll(() => artwork.evaluate(node => node.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.playState === "running").length)).toBe(0);
      }
    }
  }
});

test("the gallery content and native disclosures remain available without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const category of categories) {
    const panel = page.locator(`#${category.id}`);
    await expect(panel).toBeVisible();
    await expect(panel.locator(".portfolio-entry")).toHaveCount(category.count);
  }
  await page.getByRole("navigation", { name: "Portfolio categories", exact: true }).getByRole("link", { name: "Research", exact: true }).click();
  await expect(page).toHaveURL(/#research$/);
  // The URL changes before the browser finishes scrolling to the native anchor.
  await expect.poll(() => page.locator("#research").evaluate(panel => Math.abs(panel.getBoundingClientRect().top))).toBeLessThanOrEqual(1);
  const details = page.locator('#research .portfolio-details').filter({ hasText: "Wasserstein Regimes" });
  await details.locator(":scope > summary").click();
  await expect(details).toContainText("did not demonstrate an advantage over four simpler baselines");
  await expect(details.locator('a[href="https://wasserstein-regimes.vercel.app"]')).toBeVisible();
  await context.close();
});
