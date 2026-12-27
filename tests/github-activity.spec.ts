import { expect, test } from "@playwright/test";
import { parseCalendar, sixMonthStart } from "../lib/github-calendar";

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

test("mobile starts one calendar request before hydration and reuses it for the tiles", async ({ page }) => {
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
    await expect(page.locator("#github-activity")).toHaveAttribute("aria-busy", "true");
    await expect.poll(() => requests).toBe(1);
  } finally {
    release();
  }
  await expect(page.locator("#github-activity svg path[data-level]")).toHaveCount(5);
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
    const header = chart.locator("figcaption > span");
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
  const header = chart.locator("figcaption > span");
  const slider = chart.getByRole("slider");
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

  test("tapping outside a day restores the total and leaves other controls usable", async ({ page }) => {
    await page.route("**/api/github-activity", route => route.fulfill({ json: days }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#github-activity");
    const chart = page.locator("#github-activity");
    const header = chart.locator("figcaption > span");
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

test("a failed calendar leaves Projects in place with a working profile link and no misleading totals", async ({ page }) => {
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
  release();
  await expect(chart).toContainText("Calendar unavailable");
  await expect(projects).toHaveJSProperty("offsetTop", top);
  await expect(chart.getByRole("link")).toHaveAttribute("href", "https://github.com/kenchengkc");
  await expect(chart.getByRole("slider")).toHaveCount(0);
  await expect(chart).not.toContainText("0 contributions");
});
