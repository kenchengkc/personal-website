import { expect, test } from "@playwright/test";

test("MLflow compares query time and page visits before opening the selected scan", async ({ page }) => {
  await page.goto("/projects/mlflow");
  const fresh = page.getByRole("region", { name: "Fresh queue" });
  const archived = page.getByRole("region", { name: "Oldest 95% archived" });
  await expect(fresh).toContainText(/1\.24 ms.*27\.95 ms/);
  await expect(archived).toContainText(/1,315\.50 ms.*284\.59 ms/);

  await page.getByRole("button", { name: "Page visits" }).click();
  await expect(fresh).toContainText(/1,293.*1,595/);
  await expect(archived).toContainText(/4,578,536.*61,117/);
  await fresh.getByRole("link", { name: /^Inspect run/ }).click();
  await expect(page).toHaveURL(/#fresh\/visits$/);
  await expect(page.getByRole("slider", { name: "Playback" })).toBeVisible();
  await page.getByRole("link", { name: "Compare both cases" }).click();
  await expect(archived).toBeVisible();
  await expect(page.getByRole("button", { name: "Page visits" })).toHaveAttribute("aria-pressed", "true");
});

test("MLflow compares the same 100 trace IDs in order for each queue", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects/mlflow");
  await page.getByRole("region", { name: "Oldest 95% archived" }).getByRole("link", { name: /^Inspect run/ }).click();
  await expect(page).toHaveURL(/#archived$/);
  const original = page.getByRole("group", { name: "Row by row" });
  const probe = page.getByRole("group", { name: "Check 200 first" });
  const trace = page.getByRole("slider", { name: "Trace number" });
  const ids = (lane: typeof original) => lane.locator("[data-trace-id]").evaluateAll(
    cells => cells.map(cell => cell.getAttribute("data-trace-id")),
  );

  await expect(page.getByRole("button", { name: "Replay" })).toBeVisible();
  await expect(original).toContainText("1,315.50 ms");
  await expect(probe).toContainText("284.59 ms");
  await expect(probe).toContainText("0 of 200 qualify → bulk join");
  await expect(original.locator("[data-trace-id]")).toHaveCount(100);
  expect(await ids(probe)).toEqual(await ids(original));
  await trace.press("End");
  await expect(page.getByText("…10cfd")).toBeVisible();

  await page.getByRole("button", { name: "Fresh" }).click();
  await expect(page).toHaveURL(/\/projects\/mlflow#fresh$/);
  await expect(trace).toHaveValue("1");
  await expect(original).toContainText("1.24 ms");
  await expect(probe).toContainText("27.95 ms");
  await expect(probe).toContainText("159 of 200 candidates qualify");
  await expect(original.locator("[data-trace-id]")).toHaveCount(100);
  expect(await ids(probe)).toEqual(await ids(original));
  await expect(page.getByText("…f4239")).toBeVisible();
});

test("a fresh MLflow link restores the queue and supports scrubbing at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/projects/mlflow#fresh");
  await expect(page.getByRole("heading", { name: /original query wins/ })).toBeVisible();
  await page.getByRole("button", { name: "Pause playback" }).click();
  const playback = page.getByRole("slider", { name: "Playback" });
  await playback.press("Home");
  await expect(page.locator("[data-trace-id]")).toHaveCount(0);
  await playback.press("PageUp");
  await expect(page.getByRole("group", { name: "Row by row" })).toContainText("100 IDs");
  await expect(page.getByRole("group", { name: "Check 200 first" })).toContainText("Output");
  await page.getByRole("slider", { name: "Trace number" }).press("End");
  await expect(page.getByText("…f41b4")).toBeVisible();
  await expect(playback).toHaveValue("1000");
  await expect(page.locator("[data-trace-id]")).toHaveCount(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Oldest 95% archived" }).click();
  await expect(page).toHaveURL(/\/projects\/mlflow#archived$/);
  await playback.press("Home");
  await playback.press("PageUp");
  // The result already sits below the scan. Keep the three column headings short on phones.
  const bulk = page.getByRole("group", { name: "Check 200 first" });
  await expect(bulk.getByText("traces", { exact: true })).toBeVisible();
  await expect(bulk).toContainText("0 of 200 qualify");
  await page.getByRole("button", { name: "Show result" }).click();
  await expect(page.getByText("…10d87")).toBeVisible();
});
