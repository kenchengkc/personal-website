import { expect, test, type Page } from "@playwright/test";
import { openProductRecording } from "./helpers/gallery";

const player = (page: Page, kind: string) => page.locator(`[data-preview="${kind}"] video`);

async function expectOnlyPlaying(page: Page, kind: string) {
  await expect.poll(() => page.locator("[data-preview] video").evaluateAll(nodes =>
    nodes.filter(node => !(node as HTMLVideoElement).paused).map(node => node.closest<HTMLElement>("[data-preview]")!.dataset.preview),
  )).toEqual([kind]);
  await expect(player(page, kind)).toHaveAttribute("data-frame-ready", "true");
}

test("a tall tablet does not download the recording while reading the introduction", async ({ browser }) => {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 1024, height: 1366 } });
  const requests: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.endsWith("-preview.mp4")) requests.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(player(page, "quantiv")).toBeInViewport();
  await expect(page.locator("[data-preview] video[src]")).toHaveCount(0);
  expect(requests).toEqual([]);
  await page.locator("#work").evaluate(section => section.scrollIntoView({ behavior: "instant" }));
  await expectOnlyPlaying(page, "quantiv");
  await page.close();
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`only the more visible recording plays at ${viewport.width}px and ties keep the current player`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const files: string[] = [];
    page.on("request", request => {
      if (request.url().includes("-preview.mp4")) files.push(request.url());
    });
    await page.goto("/#work");
    await expectOnlyPlaying(page, "quantiv");
    expect(files.some(url => url.includes("fdre-preview.mp4"))).toBe(false);
    const middle = await page.evaluate(() => {
      const top = document.querySelector(".portfolio-navigation")!.getBoundingClientRect().bottom;
      const [a, b] = Array.from(document.querySelectorAll("[data-preview] video"), video => video.getBoundingClientRect());
      return scrollY + (a.top + b.bottom - top - innerHeight) / 2;
    });
    const move = (offset: number) => page.evaluate(top => scrollTo({ top, behavior: "instant" }), middle + offset);
    await move(80);
    await expectOnlyPlaying(page, "fdre");
    await expect(player(page, "quantiv")).toHaveJSProperty("readyState", 0);
    await expect(page.locator('[data-preview="quantiv"] canvas')).toBeVisible();
    await move(-3);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expectOnlyPlaying(page, "fdre");
    await move(-80);
    await expectOnlyPlaying(page, "quantiv");
    await expect(player(page, "fdre")).toHaveJSProperty("readyState", 0);
  });
}

test("play, replay and expanded windows take priority over automatic playback", async ({ page }) => {
  // Scrolling to reach Play can start FDRE and turn the button into Pause.
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/#work");
  await expectOnlyPlaying(page, "quantiv");
  const play = page.getByRole("button", { name: "Play FDRE demo", exact: true });
  await expect(play).toBeInViewport({ ratio: 1 });
  await play.click();
  await expectOnlyPlaying(page, "fdre");
  await page.getByRole("button", { name: "Replay Quantiv demo", exact: true }).click();
  await expectOnlyPlaying(page, "quantiv");
  await page.getByRole("button", { name: "Expand FDRE preview" }).click();
  await expectOnlyPlaying(page, "fdre");
  await page.getByRole("button", { name: "Pause FDRE demo" }).click();
  await page.keyboard.press("Escape");
  await openProductRecording(page, "fdre");
  await expect(player(page, "fdre")).toHaveJSProperty("paused", true);
  await expect(player(page, "quantiv")).toHaveJSProperty("paused", true);
  await openProductRecording(page, "quantiv");
  await expectOnlyPlaying(page, "quantiv");
});

test("pausing a manually selected recording lets the other one take over on scroll", async ({ page }) => {
  await page.goto("/#work");
  await page.getByRole("button", { name: "Replay Quantiv demo", exact: true }).click();
  await expectOnlyPlaying(page, "quantiv");
  await page.getByRole("button", { name: "Pause Quantiv demo", exact: true }).click();
  await player(page, "quantiv").evaluate(video => {
    const { top, height } = video.getBoundingClientRect();
    scrollBy({ top: top + height * .4, behavior: "instant" });
  });
  await expectOnlyPlaying(page, "fdre");
  await openProductRecording(page, "quantiv");
  await expect(player(page, "quantiv")).toHaveJSProperty("paused", true);
});

test("play from a visible footer brings a covered recording back into view", async ({ page }) => {
  await page.goto("/");
  await openProductRecording(page, "quantiv");
  await expectOnlyPlaying(page, "quantiv");
  const video = player(page, "quantiv");
  await video.evaluate(video => {
    const bar = document.querySelector(".portfolio-navigation")!;
    scrollBy({ top: video.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom + 4, behavior: "instant" });
  });
  await expectOnlyPlaying(page, "fdre");
  await page.getByRole("button", { name: "Play Quantiv demo", exact: true }).click();
  await expectOnlyPlaying(page, "quantiv");
  await expect(video).toBeInViewport({ ratio: .75 });
});

test("a fractional pixel at the viewport edge cannot keep a decoder loaded", async ({ page }) => {
  // Leave enough room above the first recording to scroll it fully away.
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/#work");
  await expectOnlyPlaying(page, "quantiv");
  const video = player(page, "quantiv");
  await video.evaluate(async player => {
    // Chrome can deliver its last nonzero ratio here and skip a later zero.
    scrollBy({ top: player.getBoundingClientRect().top - innerHeight + .125, behavior: "instant" });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    scrollTo({ top: 0, behavior: "instant" });
  });
  await expect(video).toHaveJSProperty("readyState", 0, { timeout: 2000 });
});
