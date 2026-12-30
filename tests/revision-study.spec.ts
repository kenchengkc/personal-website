import { expect, test } from "@playwright/test";
import rows from "../data/revision-queries.json";
import masks from "../data/revision-masks.json";

test("the gallery summarizes each recorded ranking and opens the study", async ({ page }) => {
  const expected = rows.map(row => row.published.map(hit => row.returned.includes(hit) ? "1" : "0").join(""));
  expect(masks).toEqual(expected);
  expect(expected.filter(mask => mask.includes("0"))).toHaveLength(19);
  expect(expected.join("").match(/0/g)).toHaveLength(35);
  await page.goto("/#work");
  const preview = page.locator(".revision-preview");
  await expect(preview).toContainText("115 / 150");
  await preview.getByRole("button", { name: "Searchable" }).click();
  await expect(preview).toContainText("150 / 150");
  await preview.getByRole("button", { name: "Published" }).click();
  await expect(preview).toContainText("115 / 150");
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
