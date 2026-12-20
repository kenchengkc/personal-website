import { expect, test } from "@playwright/test";
import { parseCalendar } from "../lib/github-calendar";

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

for (const width of [1440, 390, 320]) {
  test(`GitHub activity shows the full year and supports day inspection at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let requests = 0;
    await page.route("**/api/github-activity", route => {
      requests++;
      return route.fulfill({ json: days });
    });
    await page.goto("/");
    await expect(page.locator(".hero-binary-art")).toHaveAttribute("data-ready", "true");
    expect(requests).toBe(0);
    const chart = page.locator("#github-activity");
    await expect(page.locator("#work + #github-activity + #columbia")).toHaveCount(1);
    const initialHeight = (await chart.boundingBox())!.height;
    await chart.scrollIntoViewIfNeeded();
    await expect(chart).toContainText("1,002 contributions in the last year");
    expect(requests).toBe(1);
    expect((await chart.boundingBox())!.height).toBeCloseTo(initialHeight, 0);
    expect(await chart.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const halves = chart.locator(".github-weeks svg");
    const first = (await halves.first().boundingBox())!;
    const last = (await halves.last().boundingBox())!;
    expect(last.y > first.y + first.height).toBe(width < 640);
    expect(await halves.locator("path").evaluateAll(paths =>
      paths.reduce((sum, path) => sum + (path.getAttribute("d")!.match(/M/g)?.length ?? 0), 0),
    )).toBe(days.length);
    await halves.first().click({ position: { x: 4, y: 4 } });
    await expect(chart).toContainText("Jan 5, 2025 · 1 contribution");
    const slider = chart.getByRole("slider");
    await slider.focus();
    await slider.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "Jan 4, 2026 · 1,001 contributions");
    await slider.press("ArrowLeft");
    await expect(chart).toContainText("Jan 3, 2026 · 0 contributions");
  });
}

test("an unavailable calendar leaves a working profile link and no misleading totals", async ({ page }) => {
  await page.route("**/api/github-activity", route => route.fulfill({ status: 502 }));
  await page.goto("/#github-activity");
  const chart = page.locator("#github-activity");
  await expect(chart).toBeInViewport();
  await expect(chart).toContainText("Calendar unavailable");
  await expect(chart.getByRole("link")).toHaveAttribute("href", "https://github.com/kenchengkc");
  await expect(chart.getByRole("slider")).toHaveCount(0);
  await expect(chart).not.toContainText("0 contributions");
});
