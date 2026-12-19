import { expect, test, type Locator } from "@playwright/test";
import { openProjectAnimation } from "./helpers/gallery";

async function advanceTo(artwork: Locator, phase: string) {
  const next = artwork.getByRole("button", { name: "Next event", exact: true });
  const pane = artwork.locator(".amazon-pane");
  const height = await pane.evaluate(node => node.clientHeight);
  for (let step = 0; step < 20 && (await artwork.getAttribute("data-phase")) !== phase; step++) {
    await next.click();
    expect(await pane.evaluate(node => node.clientHeight), "The pipeline height should stay fixed as the log changes").toBe(height);
  }
  await expect(artwork).toHaveAttribute("data-phase", phase);
}

for (const width of [320, 1440]) {
  test(`Amazon stages a revision for its readers and activates it on the next run at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const artwork = await openProjectAnimation(page, "amazon");
    const arrow = artwork.getByRole("button", { name: "View configuration diff" });
    await expect(arrow).toBeHidden();
    await expect(artwork.getByRole("status")).toContainText(/Run 184 uses v41.*run 185/);
    await expect(artwork.getByRole("combobox", { name: /run/i })).toHaveCount(0);
    const diff = artwork.getByRole("region", { name: "Configuration file diff" });
    const horizon = diff.getByRole("spinbutton", { name: "New value for horizon_weeks" });
    const push = artwork.getByRole("button", { name: "Click to push version 42", exact: true });
    const file = artwork.getByRole("button", { name: "Edit forecast-window.json", exact: true });
    await expect(file).toContainText(/v42.*− 12 weeks.*\+ 16 weeks/s);
    await expect(artwork.locator("[data-destination]")).toHaveText([
      /feature-prep.*v41 · 12 weeks/s, /demand-model.*v41 · 12 weeks/s, /forecast-publisher.*v41 · 12 weeks/s,
    ]);
    await file.press("Enter");
    await expect(horizon).toBeInViewport();
    await horizon.fill("12");
    await expect(diff.getByText("No changes", { exact: true })).toBeVisible();
    await expect(push).toBeDisabled();
    await horizon.fill("1.5");
    await expect(push).toBeDisabled();
    await horizon.fill("104");
    await expect(file).toContainText("+ 104 weeks");
    await expect(diff.locator('[data-kind="delete"][data-old-line="3"]')).toContainText("12");
    await expect(diff.locator('[data-kind="add"][data-new-line="3"]')).toContainText('"horizon_weeks"');
    await expect(diff).toContainText("@@ -1,5 +1,5 @@");
    await expect(artwork.locator('[data-consumer="0"]')).toHaveCount(0);
    await expect(artwork.locator("[data-consumer]")).toHaveCount(3);
    await push.press("Enter");
    await expect(artwork).toHaveAttribute("data-phase", "push");
    await expect(arrow).toBeHidden();
    await expect(artwork.getByRole("button", { name: "Pause", exact: true })).toHaveCount(0);
    await advanceTo(artwork, "queued");
    const readers = artwork.locator("[data-consumer]");
    for (const row of await readers.all()) {
      await expect(row).toHaveAttribute("data-state", "staged");
      await expect(row).toContainText("v42 ready");
    }
    await expect(artwork.getByRole("status")).toContainText(/184.*v41/);

    // Ingestion does not read forecast-window.json. It starts without activating any delivery.
    const next = artwork.getByRole("button", { name: "Next event", exact: true });
    const progress = artwork.locator("[data-run-progress]");
    await next.click();
    await expect(artwork.locator('[data-consumer][data-state="applied"]')).toHaveCount(0);
    await expect(progress).toHaveAttribute("data-run-progress", "0.25");
    for (const [index, time] of ["07:04", "07:12", "07:20"].entries()) {
      await next.click();
      await expect(artwork.locator('[data-consumer][data-state="applied"]')).toHaveCount(index + 1);
      await expect(artwork.locator(`[data-consumer="${index + 1}"]`)).toContainText(time);
      await expect(progress).toHaveAttribute("data-run-progress", ["0.5", "0.75", "1"][index]);
    }
    await advanceTo(artwork, "complete");
    await expect(progress).toHaveAttribute("data-run-progress", "1");
    await expect.poll(() => progress.evaluate(node => {
      const fill = parseFloat(getComputedStyle(node, "::after").width);
      const track = node.getBoundingClientRect().width;
      return track > 0 ? fill / track : 0;
    })).toBeGreaterThan(0.98);
    await expect(artwork.getByRole("status")).toContainText(/185.*v42/);
    await expect(arrow).toBeVisible();
    const arrowBounds = (await arrow.boundingBox())!;
    const lastRoute = (await readers.last().boundingBox())!;
    const pane = (await artwork.locator(".amazon-pane").boundingBox())!;
    expect(arrowBounds.y).toBeGreaterThanOrEqual(lastRoute.y + lastRoute.height - 1);
    expect(arrowBounds.y + arrowBounds.height).toBeLessThanOrEqual(pane.y + pane.height + 1);
    await arrow.click();
    await expect(arrow).toBeHidden();
    await expect(diff.locator('[data-kind="add"]')).toBeInViewport();
    await artwork.getByRole("button", { name: "Edit again" }).click();
    await expect(arrow).toBeHidden();
    await expect(horizon).toHaveValue("104");
    const pushNextVersion = artwork.getByRole("button", { name: "Click to push version 43", exact: true });
    await expect(pushNextVersion).toBeDisabled();
    await horizon.fill("24");
    await pushNextVersion.click();
    await advanceTo(artwork, "complete");
    await expect(artwork.getByRole("status")).toContainText(/186.*v43/);
    expect(await artwork.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("the completed push arrow only bounces while Amazon is on screen", async ({ page }) => {
  await page.goto("/#work");
  const artwork = await openProjectAnimation(page, "amazon");
  await artwork.getByRole("button", { name: "Click to push version 42" }).click();
  await artwork.getByRole("button", { name: "Pause", exact: true }).click();
  await advanceTo(artwork, "complete");
  const arrow = artwork.locator(".amazon-diff-arrow svg");
  const bouncing = () => arrow.evaluate(node => node.getAnimations().some(animation => animation.playState === "running"));
  await expect.poll(bouncing).toBe(true);
  await page.getByRole("tab", { name: "Research" }).click();
  await expect.poll(bouncing).toBe(false);
  await page.getByRole("tab", { name: "Work", exact: true }).click();
  await expect.poll(bouncing).toBe(true);
});

test("switching the author and edited file changes the diff and recipient routes", async ({ page }) => {
  await page.goto("/");
  const artwork = await openProjectAnimation(page, "amazon");
  const publishing = artwork.getByRole("button", { name: /^Publishing/ });
  await publishing.press("Enter");
  await expect(publishing).toHaveAttribute("aria-pressed", "true");
  const file = artwork.getByRole("combobox", { name: "Configuration file" });
  await expect(file).toHaveValue("delivery");
  await artwork.getByRole("combobox", { name: "New value for format" }).selectOption("jsonl");
  await expect(artwork.locator("[data-consumer]")).toHaveCount(2);
  await expect(artwork.locator('[data-consumer="2"]')).toContainText(/SNS.*Lambda.*demand-model/s);
  await expect(artwork.locator('[data-consumer="3"]')).toContainText(/S3.*CloudFormation.*forecast-publisher/s);
  await file.selectOption("window");
  await expect(artwork.locator("[data-consumer]")).toHaveCount(3);
  await file.selectOption("delivery");
  await expect(artwork.getByRole("combobox", { name: "New value for format" })).toHaveValue("jsonl");
  await artwork.getByRole("button", { name: /^Ingestion/ }).press("Enter");
  await expect(file).toHaveValue("input");
  await expect(artwork.locator('[data-consumer="0"]')).toContainText("sales-ingest");
  await expect(artwork.locator('[data-consumer="2"], [data-consumer="3"]')).toHaveCount(0);
  await artwork.getByRole("spinbutton", { name: "New value for history_days" }).fill("730");
  await artwork.getByRole("button", { name: "Click to push version 42", exact: true }).click();
  await expect(artwork.locator('[data-kind="add"]')).toContainText('"history_days": 730');
});
