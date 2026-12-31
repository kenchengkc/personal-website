import { expect, test } from "@playwright/test";
import rows from "../data/revision-queries.json";
import example from "../data/revision-preview.json";

test("the preview alternates rankings only while visible and lets visitors hold either view", async ({ page }) => {
  await page.clock.install();
  await page.goto("/#work");
  await page.locator("#portfolio-work[data-interactive]").waitFor();
  const preview = page.locator(".revision-preview");
  const published = preview.getByRole("button", { name: "Published" });
  const searchable = preview.getByRole("button", { name: "Searchable" });
  const progressBar = ".animated-artwork-step-progress";
  const countdown = preview.locator(progressBar);
  const fraction = () => countdown.evaluate(bar => new DOMMatrixReadOnly(getComputedStyle(bar).transform).a);
  const show = async () => {
    await preview.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(preview).toHaveAttribute("data-playing", "true");
  };

  await show();
  await expect(published).toHaveAttribute("aria-pressed", "true");
  await expect(published.locator(progressBar)).toHaveCount(1);
  await expect.poll(() => countdown.evaluate(bar => bar.getAnimations()[0]?.effect?.getTiming().duration)).toBe(5000);
  await page.clock.fastForward(5100);
  await expect(searchable).toHaveAttribute("aria-pressed", "true");
  await expect(searchable.locator(progressBar)).toHaveCount(1);
  await expect(preview).toContainText("150 / 150");
  await page.clock.fastForward(5100);
  await expect(published).toHaveAttribute("aria-pressed", "true");
  await expect(preview).toContainText("115 / 150");

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(preview).toHaveAttribute("data-playing", "false");
  await expect(countdown).toHaveCount(1);
  await page.clock.fastForward(5100);
  await expect(published).toHaveAttribute("aria-pressed", "true");
  await show();
  await page.clock.fastForward(5100);
  await expect(searchable).toHaveAttribute("aria-pressed", "true");

  await page.clock.fastForward(2000);
  await preview.getByRole("button", { name: "Pause automatic comparison" }).click();
  await expect(countdown).toBeVisible();
  const held = await fraction();
  expect(held).toBeGreaterThanOrEqual(.39);
  expect(held).toBeLessThan(.6);
  await page.clock.fastForward(5100);
  expect(await fraction()).toBeCloseTo(held, 3);
  await expect(searchable).toHaveAttribute("aria-pressed", "true");
  await preview.getByRole("button", { name: "Resume automatic comparison" }).click();
  expect(await fraction()).toBeGreaterThanOrEqual(held - .01);
  await page.clock.fastForward(1600);
  await expect(searchable).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward(1600);
  await expect(published).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward(1000);
  await published.click();
  await expect(countdown).toBeVisible();
  const pinned = await fraction();
  await page.clock.fastForward(5100);
  expect(await fraction()).toBeCloseTo(pinned, 3);
  await expect(published).toHaveAttribute("aria-pressed", "true");
  await preview.getByRole("button", { name: "Replay ranking" }).click();
  await expect.poll(fraction).toBe(0);
});

test("the gallery traces the study’s first missing result and keeps the Faiss run fixed", async ({ page }) => {
  const expected = rows.flatMap(row => row.published.filter(hit => row.returned.includes(hit)));
  expect(example.questions).toBe(rows.length);
  expect(example.publishedHits).toBe(expected.length);
  expect(example.published).toEqual(rows[0].published);
  expect(example.returned).toEqual(rows[0].returned);
  expect(rows.every(row => row.searchable.every((hit, i) => hit === row.returned[i]))).toBe(true);
  await page.goto("/#work");
  await page.locator("#portfolio-work[data-interactive]").waitFor();
  const preview = page.locator(".revision-preview");
  await preview.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(preview).toHaveAttribute("data-playing", "true");
  const ranks = preview.getByRole("list");
  const recorded = rows[0].returned;
  const readRanks = (items: Element[]) => items.map(item => item.getAttribute("title"));
  expect(await ranks.first().locator("li").evaluateAll(readRanks)).toEqual(rows[0].published);
  await expect(preview).toContainText("4/5 matches");
  await expect(preview).toContainText("115 / 150");
  await expect(preview.locator(".revision-paths > svg > path")).toHaveCount(5);
  await expect(preview.locator(".revision-extra")).toHaveCount(1);
  const results = ranks.last().locator("li");
  expect(await results.evaluateAll(readRanks)).toEqual(recorded);
  await preview.getByRole("button", { name: "Searchable" }).click();
  await expect(preview).toContainText("5/5 matches");
  await expect(preview).toContainText("150 / 150");
  await expect(preview.locator(".revision-extra")).toHaveCount(0);
  for (const list of await ranks.all()) {
    expect(await list.locator("li").evaluateAll(readRanks)).toEqual(recorded);
  }
  await preview.getByRole("button", { name: "Published" }).click();
  await expect(preview).toContainText("115 / 150");
  await preview.getByRole("button", { name: "Replay ranking" }).click();
  await expect.poll(() => preview.evaluate(el => el.getAnimations({ subtree: true })
    .some(a => a instanceof CSSAnimation && a.animationName === "revision-join" && a.playState === "running"))).toBe(true);
  const entry = page.locator('[data-project="revision-index"]');
  const study = entry.getByRole("link", { name: "Interactive study for Revision Index" });
  await expect(study).toHaveAttribute("href", "/projects/revision-index");
  const opened = page.waitForEvent("popup");
  await study.click();
  const replay = await opened;
  await expect(replay).toHaveURL("/projects/revision-index");
  await expect(replay.getByRole("heading", { name: /perfect recall/ })).toBeVisible();
  await replay.close();
});

test("the full ranking fits narrow screens and stays still with reduced motion", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/#work");
  const entry = page.locator('[data-project="revision-index"]');
  const preview = entry.locator(".revision-preview");
  await preview.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await expect(preview.getByRole("button", { name: "Replay ranking" })).toHaveCount(0);
  await expect(preview.getByRole("button", { name: /automatic comparison/ })).toHaveCount(0);
  await expect(preview.locator(".animated-artwork-step-progress")).toHaveCount(0);
  await page.clock.fastForward(5100);
  await expect(preview).toContainText("115 / 150");
  for (const expanded of [false, true]) {
    if (expanded) await entry.getByRole("button", { name: "Expand Revision Index preview" }).click();
    for (const label of ["Published", "Searchable"]) {
      await preview.getByRole("button", { name: label }).click();
      expect(await preview.evaluate(el => {
        const { left, right } = el.getBoundingClientRect();
        return el.getAnimations({ subtree: true }).length === 0 &&
          [...el.querySelectorAll("li span")].every(item => {
            const bounds = item.getBoundingClientRect();
            return bounds.left >= left && bounds.right <= right;
          });
      })).toBe(true);
    }
  }
});

test("the reference changes but the observed trace stays fixed", async ({ page }) => {
  await page.goto("/projects/revision-index");
  const replay = page.getByRole("region", { name: "Recorded Faiss replay" });
  const ranks = page.getByRole("list");
  await expect(replay).toContainText("115 / 150");
  await expect(replay.locator('[data-match="false"]')).toHaveCount(35);
  await expect(ranks.first().locator("li").first()).toContainText("TimeSeriesSplitPending");
  await expect(ranks.last().locator("li").first()).toContainText("LeavePOut");
  const recorded = await ranks.last().innerText();
  await replay.getByRole("button", { name: "Searchable" }).click();
  await expect(replay).toContainText("150 / 150");
  await expect(replay.locator('[data-match="true"]')).toHaveCount(150);
  expect(await ranks.last().innerText()).toBe(recorded);
  expect(await ranks.first().innerText()).toBe(recorded);
  await page.getByRole("button", { name: "Previous question" }).click();
  await expect(page.getByText(rows[29].text, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByText(rows[0].text, { exact: true })).toBeVisible();
});

test("a shared view restores the question, collection and repair budget", async ({ page }) => {
  await page.goto("/projects/revision-index");
  const table = page.getByRole("table");
  await expect(table).toContainText("825.87");
  await expect(table).toContainText("+8.23 pp");
  await expect(table).toContainText("+0.75 pp");
  await page.getByRole("button", { name: "5", exact: true }).click();
  await expect(table).toContainText("-0.30 pp");
  await page.getByRole("button", { name: /^Question 2,/ }).click();
  await page.getByRole("button", { name: "Searchable" }).click();
  await page.getByRole("button", { name: "Share" }).click();
  const value = await page.getByRole("textbox", { name: "Select and copy this link" }).inputValue();
  expect(value).toMatch(/#searchable\/user-folds\/5$/);
  await page.reload();
  await expect(table).toContainText("721.24");
  await expect(page.getByText(rows[1].text, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Searchable" })).toHaveAttribute("aria-pressed", "true");
});

test("all 30 questions fit on narrow phones, tablets and desktop", async ({ page }) => {
  await page.goto("/projects/revision-index#unknown/bad/7");
  const controls = page.getByRole("group", { name: "Select a question" }).getByRole("button");
  await expect(controls).toHaveCount(30);
  for (const width of [320, 390, 768, 900, 1440]) {
    await page.setViewportSize({ width, height: 830 });
    await page.evaluate(() => document.fonts.ready);
    for (let i = 0; i < rows.length; i++) {
      await controls.nth(i).click();
      await expect(page.getByRole("heading", { name: rows[i].text, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});
