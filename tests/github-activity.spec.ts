import { expect, test } from "@playwright/test";
import fallback from "../data/github-activity.json";
import { isCompleteCalendar, packCalendar, parseCalendar, sixMonthStart, unpackCalendar } from "../lib/github-calendar";

const days = Array.from({ length: 365 }, (_, i) => ({
  date: new Date(Date.UTC(2025, 0, 5 + i)).toISOString().slice(0, 10),
  count: i === 0 ? 1 : i === 364 ? 1001 : 0,
  level: i === 0 ? 1 : i === 364 ? 4 : 0,
}));

test("GitHub calendar preserves dates, counts and shades and rejects incomplete data", () => {
  const cells = days.toReversed()
    .map(({ date, level, count }) => `<td data-date="${date}" id="cell" data-level="${level}"></td>
      <tool-tip>${count ? count.toLocaleString("en-US") : "No"} contribution${count === 1 ? "" : "s"} on ${date}</tool-tip>`);
  const html = `<h2 id="js-contribution-activity-description">1,002 contributions in the last year</h2>${cells.join("")}`;
  expect(parseCalendar(html)).toEqual(days);
  expect(() => parseCalendar(html.replace("1,002", "999"))).toThrow();
  expect(() => parseCalendar(html.replace(cells[1], ""))).toThrow();
});

test("a six-month window ending on August 31 starts on March 1", () => {
  const throughAugust = days.filter(day => day.date <= "2025-08-31");
  expect(throughAugust[sixMonthStart(throughAugust)].date).toBe("2025-03-01");
});

test("the compact build snapshot preserves dates, levels and large counts", () => {
  expect(unpackCalendar(packCalendar(days))).toEqual(days);
  expect(isCompleteCalendar(unpackCalendar(fallback))).toBe(true);
  expect(isCompleteCalendar(days.with(20, { ...days[20], level: 5 }))).toBe(false);
  expect(isCompleteCalendar(days.with(20, { ...days[20], count: -1 }))).toBe(false);
  expect(isCompleteCalendar(days.slice(1))).toBe(false);
});

test.describe("static GitHub activity", () => {
  test.use({ javaScriptEnabled: false });

  test("the initial HTML includes the right wall and dated total without JavaScript", async ({ page }) => {
    await page.goto("/");
    const chart = page.locator("#github-activity");
    for (const width of [320, 820]) {
      await page.setViewportSize({ width, height: 844 });
      const grid = chart.locator(".github-weeks svg:visible");
      const total = chart.locator("figcaption > span:visible");
      await expect(total).toContainText(width === 320 ? "6 mo to" : "Year to");
      await expect(grid.locator("path")).toHaveCount(5);
      const cells = await grid.locator("path").evaluateAll(paths =>
        paths.reduce((sum, path) => sum + (path.getAttribute("d")!.match(/M/g)?.length ?? 0), 0));
      expect(cells).toBeGreaterThanOrEqual(width === 320 ? 181 : 365);
      expect(cells).toBeLessThanOrEqual(width === 320 ? 184 : 371);
      expect(await chart.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
    await expect(chart.getByRole("slider")).toHaveCount(0);
  });
});

test("mobile paints the snapshot before hydration and refreshes once near the wall", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/_next/static/**/*.js", async route => {
    await ready;
    await route.continue();
  });
  let requests = 0;
  await page.route("**/api/github-activity", route => {
    requests++;
    return route.fulfill({ json: days });
  });
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator("#github-activity .github-weeks svg:visible")).toHaveCount(1);
    await expect(page.locator("#github-activity figcaption > span:visible")).toContainText("6 mo to");
    expect(requests).toBe(0);
  } finally {
    release();
  }
  await page.locator("#github-activity").scrollIntoViewIfNeeded();
  await expect(page.locator("#github-activity figcaption > span:visible")).toHaveText("1,001 contributions in 6 mo");
  await expect(page.locator("#github-activity svg path[data-level]")).toHaveCount(5);
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName("wall-ready").length)).toBe(1);
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName("wall-fresh").length)).toBe(1);
  expect(requests).toBe(1);
});

for (const width of [1440, 390, 320]) {
  test(`GitHub activity above Projects shows the correct dates and total at ${width}px`, async ({ page }) => {
    const mobile = width <= 640;
    await page.setViewportSize({ width, height: 844 });
    let requests = 0;
    let release!: () => void;
    const ready = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/github-activity", async route => {
      requests++;
      await ready;
      return route.fulfill({ json: days });
    });
    await page.goto("/");
    const chart = page.locator("#github-activity");
    await expect(page.locator("#home + #github-activity + #work")).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    const initialHeight = (await chart.boundingBox())!.height;
    release();
    await chart.scrollIntoViewIfNeeded();
    const total = mobile ? "1,001 contributions in 6 mo" : "1,002 contributions in the last year";
    const header = chart.locator("figcaption > span:visible");
    await expect(header).toHaveText(total);
    await expect(chart).not.toContainText(/Less|More/);
    expect(requests).toBe(1);
    expect((await chart.boundingBox())!.height).toBeCloseTo(initialHeight, 0);
    expect(await chart.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const grid = chart.locator(".github-weeks svg");
    await expect(grid).toHaveCount(1);
    expect(await grid.locator("path").evaluateAll(paths =>
      paths.reduce((sum, path) => sum + (path.getAttribute("d")!.match(/M/g)?.length ?? 0), 0),
    )).toBe(mobile ? 184 : days.length);
    const firstDate = mobile ? "0 contributions on Jul 5, 2025" : "1 contribution on Jan 5, 2025";
    const box = (await grid.boundingBox())!;
    if (mobile) {
      await grid.click({ position: { x: 4, y: 4 } });
      await expect(grid.locator("rect")).toHaveCount(0);
      await grid.click({ position: { x: 4, y: box.height - 4 } });
      await expect(header).toHaveText("0 contributions on Jul 5");
    } else {
      await grid.hover({ position: { x: 4, y: 4 } });
      await expect(header).toHaveText(firstDate);
      await grid.hover({ position: { x: box.width - 4, y: 4 } });
      await expect(header).toHaveText("1,001 contributions on Jan 4, 2026");
      await chart.locator("figcaption").hover();
      await expect(header).toHaveText(total);
      await expect(grid.locator("rect")).toHaveCount(0);
    }
    const slider = chart.getByRole("slider");
    await slider.focus();
    await slider.press("Home");
    await expect(slider).toHaveAttribute("aria-valuetext", firstDate);
    await slider.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "1,001 contributions on Jan 4, 2026");
    await slider.press("ArrowLeft");
    await expect(header).toHaveText(mobile ? "0 contributions on Jan 3" : "0 contributions on Jan 3, 2026");
    await slider.blur();
    await expect(header).toHaveText(total);
  });
}

test("resizing switches the calendar range without fetching the data again", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/github-activity", route => {
    requests++;
    return route.fulfill({ json: days });
  });
  await page.goto("/#github-activity");
  const chart = page.locator("#github-activity");
  const header = chart.locator("figcaption > span:visible");
  const slider = chart.getByRole("slider");
  await expect(header).toHaveText("1,002 contributions in the last year");
  await slider.press("Home");
  await expect(header).toHaveText("1 contribution on Jan 5, 2025");
  await page.setViewportSize({ width: 640, height: 800 });
  await expect(header).toHaveText("1,001 contributions in 6 mo");
  await page.setViewportSize({ width: 641, height: 800 });
  await expect(header).toHaveText("1 contribution on Jan 5, 2025");
  await slider.blur();
  await expect(header).toHaveText("1,002 contributions in the last year");
  expect(requests).toBe(1);
});

test.describe("mobile GitHub activity", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("iPad taps toggle the full-year chart and drags never select a tile", async ({ page }) => {
    await page.route("**/api/github-activity", route => route.fulfill({ json: days }));
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/#github-activity");
    const chart = page.locator("#github-activity");
    const header = chart.locator("figcaption > span:visible");
    const grid = chart.locator(".github-weeks svg");
    const total = "1,002 contributions in the last year";
    await expect(header).toHaveText(total);
    const box = (await grid.boundingBox())!;
    const first = { position: { x: box.width / 106, y: box.height / 14 } };
    await grid.tap(first);
    await expect(header).toHaveText("1 contribution on Jan 5, 2025");
    await grid.tap(first);
    await expect(header).toHaveText(total);
    await grid.tap(first);
    await header.tap();
    await expect(header).toHaveText(total);

    const touch = {
      isPrimary: true, pointerType: "touch", pointerId: 8,
      clientX: box.x + first.position.x, clientY: box.y + first.position.y,
    };
    const tile = grid.locator('[data-level="1"]');
    await tile.dispatchEvent("pointerdown", touch);
    await expect(header).toHaveText(total);
    await tile.dispatchEvent("pointermove", { ...touch, clientY: touch.clientY + 35 });
    await tile.dispatchEvent("pointerup", touch);
    await expect(header).toHaveText(total);
    await tile.dispatchEvent("pointerdown", touch);
    await tile.dispatchEvent("pointercancel", touch);
    await tile.dispatchEvent("pointerup", touch);
    await expect(header).toHaveText(total);
    await expect(grid.locator("rect")).toHaveCount(0);
  });

  test("tapping outside a day restores the total and leaves other controls usable", async ({ page }) => {
    await page.route("**/api/github-activity", route => route.fulfill({ json: days }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#github-activity");
    const chart = page.locator("#github-activity");
    const header = chart.locator("figcaption > span:visible");
    const grid = chart.locator(".github-weeks svg");
    const research = page.getByRole("tab", { name: "Research", exact: true });
    await expect(header).toHaveText("1,001 contributions in 6 mo");
    const { width, height } = (await grid.boundingBox())!;

    for (const tapOutside of [
      () => header.tap(),
      () => chart.locator(".github-months").tap(),
      () => chart.tap({ position: { x: 4, y: 8 } }),
      // The middle of this 28-week grid is the gap between two columns.
      () => grid.tap({ position: { x: width / 2, y: height / 2 } }),
      () => research.tap(),
    ]) {
      await grid.tap({ position: { x: width - 4, y: 4 } });
      await expect(header).toHaveText("1,001 contributions on Jan 4");
      await tapOutside();
      await expect(header).toHaveText("1,001 contributions in 6 mo");
      await expect(grid.locator("rect")).toHaveCount(0);
    }
    await expect(research).toHaveAttribute("aria-selected", "true");
  });

  test("taps switch between daily counts and the six-month total without moving Projects", async ({ page }) => {
    const activity = days.map((day, index) => index === days.length - 1 ? { ...day, count: 123456 } : day);
    await page.route("**/api/github-activity", route => route.fulfill({ json: activity }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#github-activity");
    const caption = page.locator("#github-activity figcaption");
    const grid = page.locator(".github-weeks svg");
    const projects = page.locator("#work");
    const total = "123,456 contributions in 6 mo";
    await expect(caption).toContainText(total);
    await page.evaluate(() => document.fonts.ready);

    for (const width of [390, 381, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const { link, count, fits } = await caption.evaluate(el => ({
        link: el.querySelector("a")!.getBoundingClientRect().toJSON(),
        count: el.querySelector("span")!.getBoundingClientRect().toJSON(),
        fits: el.scrollWidth <= el.clientWidth && el.clientHeight < 30,
      }));
      expect(count.x).toBeGreaterThan(link.x + link.width);
      expect(count.y + count.height / 2).toBeCloseTo(link.y + link.height / 2, 0);
      expect(fits).toBe(true);

      const top = await projects.evaluate((element: HTMLElement) => element.offsetTop);
      const box = (await grid.boundingBox())!;
      const latest = { position: { x: box.width - 4, y: 4 } };
      await grid.tap({ position: { x: 4, y: box.height - 4 } });
      await expect(caption).toContainText("0 contributions on Jul 5");
      await grid.tap(latest);
      await expect(caption).toContainText("123,456 contributions on Jan 4");
      await expect(projects).toHaveJSProperty("offsetTop", top);
      await grid.tap(latest);
      await expect(caption).toContainText(total);
      await expect(grid.locator("rect")).toHaveCount(0);
    }
  });
});

test("a failed refresh keeps the dated snapshot, working profile link and stable project position", async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/github-activity", async route => {
    await ready;
    return route.fulfill({ status: 502 });
  });
  await page.goto("/#github-activity");
  const chart = page.locator("#github-activity");
  await expect(chart).toBeInViewport();
  await page.evaluate(() => document.fonts.ready);
  const projects = page.locator("#work");
  const top = await projects.evaluate((element: HTMLElement) => element.offsetTop);
  const header = chart.locator("figcaption > span:visible");
  await expect(header).toContainText("Year to");
  const snapshot = await header.innerText();
  const response = page.waitForResponse("**/api/github-activity");
  release();
  expect((await response).status()).toBe(502);
  await expect(header).toHaveText(snapshot);
  await expect(chart.locator(".github-weeks svg path")).toHaveCount(5);
  await expect(projects).toHaveJSProperty("offsetTop", top);
  await expect(chart.getByRole("link")).toHaveAttribute("href", "https://github.com/kenchengkc");
  await chart.getByRole("slider").press("Home");
  await expect(header).toContainText(/contributions? on/);
});
