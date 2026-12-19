import { expect, test } from "@playwright/test";
import { openProductRecording } from "./helpers/gallery";

test("recorded previews have a real, decoded poster before JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const kind of ["quantiv", "fdre"]) {
    const preview = page.locator(`[data-artwork="${kind}"]`);
    await preview.scrollIntoViewIfNeeded();
    const poster = preview.locator(".product-browser-poster");
    await expect(poster).toBeVisible();
    await expect.poll(() => poster.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  }
  await context.close();
});

for (const kind of ["quantiv", "fdre"] as const) {
  test(`${kind} keeps its preview visible until a video frame is ready`, async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**/media/${kind}-preview.mp4*`, async route => {
      await held;
      await route.continue();
    });
    try {
      await page.goto("/#work", { waitUntil: "domcontentloaded" });
      const preview = await openProductRecording(page, kind);
      const poster = preview.locator(".product-browser-poster");
      const video = preview.locator("video");
      await expect(poster).toBeVisible();
      await expect.poll(() => poster.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
      expect(await video.evaluate((node: HTMLVideoElement) => node.readyState)).toBeLessThan(2);
      const before = await preview.boundingBox();
      release();
      await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState >= 2 && !node.paused && node.currentTime > 0)).toBe(true);
      await expect(poster).toBeHidden();
      expect(await preview.boundingBox()).toEqual(before);
    } finally { release(); }
  });
}

test("offscreen recordings do not download their video files", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  const videos: string[] = [];
  page.on("request", request => {
    if (/\/(?:quantiv|fdre)-preview\.mp4/.test(request.url())) videos.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(videos).toEqual([]);
});

for (const kind of ["quantiv", "fdre"] as const) {
  test(`${kind} releases its decoder and keeps the last frame through an interrupted return`, async ({ page }) => {
    if (kind === "fdre") {
      // Also cover decoders that expose timestamps but cannot copy RGBA pixels.
      await page.addInitScript(() => {
        VideoFrame.prototype.copyTo = () => Promise.reject(new Error("Unsupported pixel format"));
      });
    }
    await page.goto("/#work");
    const preview = await openProductRecording(page, kind);
    const video = preview.locator("video");
    const saved = preview.locator("canvas");
    await expect(video).toHaveAttribute("data-frame-ready", "true");
    // Stop between keyframes without changing the visitor's autoplay choice.
    const timestamp = await video.evaluate(async (player: HTMLVideoElement) => {
      player.pause();
      player.currentTime = 3.21;
      await new Promise(resolve => player.addEventListener("seeked", resolve, { once: true }));
      const frame = new VideoFrame(player);
      const time = frame.timestamp;
      frame.close();
      return time;
    });
    const leave = () => page.getByRole("tab", { name: "Research", exact: true }).click();
    const resume = () => page.getByRole("tab", { name: "Work", exact: true }).click();
    await leave();
    await expect(video).not.toHaveAttribute("src", { timeout: 2000 });
    await expect(video).toHaveJSProperty("readyState", 0);
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const url = `**/media/${kind}-preview.mp4*`;
    await page.route(url, async route => {
      await held;
      await route.continue();
    });
    try {
      const request = page.waitForRequest(url);
      await resume();
      await request;
      await expect(saved).toBeVisible();
      const before = await saved.evaluateHandle((canvas: HTMLCanvasElement) => canvas.toDataURL());
      await leave();
      await expect(video).not.toHaveAttribute("src", { timeout: 2000 });
      await resume();
      await expect(saved).toBeVisible();
      expect(await saved.evaluate((canvas: HTMLCanvasElement, previous) => canvas.toDataURL() === previous, before)).toBe(true);
      await before.dispose();
      const position = await video.evaluate((player: HTMLVideoElement) => player.currentTime);
      expect(position).toBeCloseTo(timestamp / 1e6, 6);
    } finally {
      release();
    }
    await expect(video).toHaveAttribute("data-frame-ready", "true");
    await expect(saved).toBeHidden();
    await expect(video).toHaveJSProperty("paused", false);
    await expect.poll(() => video.evaluate((player: HTMLVideoElement) => player.currentTime)).toBeGreaterThan(timestamp / 1e6);
  });
}

test("scrolling away on mobile unloads the recording without losing its frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#work");
  const preview = await openProductRecording(page, "quantiv");
  const video = preview.locator("video");
  await expect(video).toHaveAttribute("data-frame-ready", "true");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(video).not.toHaveAttribute("src", { timeout: 2000 });
  await expect(preview.locator("canvas")).toHaveJSProperty("width", 1000);
  await preview.scrollIntoViewIfNeeded();
  await expect(video).toHaveAttribute("data-frame-ready", "true");
  await expect(video).toHaveJSProperty("paused", false);
  await expect(preview.locator("canvas")).toBeHidden();
});

test("an idle recording retains its paused frame and position while its decoder is released", async ({ page }) => {
  await page.goto("/#work");
  const preview = await openProductRecording(page, "quantiv");
  const video = preview.locator("video");
  const saved = preview.locator("canvas");
  await expect(video).toHaveAttribute("data-frame-ready", "true");
  await preview.getByRole("button", { name: "Pause Quantiv demo" }).click();
  await video.evaluate((player: HTMLVideoElement) => { player.currentTime = 4; });
  await expect(video).toHaveJSProperty("seeking", false);
  await page.getByRole("tab", { name: "Research", exact: true }).click();
  await expect(video).toHaveJSProperty("readyState", 0, { timeout: 2000 });
  await expect(saved).toHaveJSProperty("width", 1000);
  await expect(saved).toHaveJSProperty("height", 680);

  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/media/quantiv-preview.mp4*", async route => {
    await held;
    await route.continue();
  });
  try {
    await page.getByRole("tab", { name: "Work", exact: true }).click();
    await expect(saved).toBeVisible();
    await expect(video).toHaveJSProperty("paused", true);
    await expect(video).not.toHaveAttribute("src");
  } finally { release(); }
  await preview.getByRole("button", { name: "Play Quantiv demo", exact: true }).click();
  await expect(saved).toHaveJSProperty("width", 0);
  await expect(video).toHaveAttribute("data-frame-ready", "true");
  expect(await video.evaluate((player: HTMLVideoElement) => player.currentTime)).toBeGreaterThanOrEqual(4);
});

test("leaving Work cancels a stalled recording after the idle delay", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/media/quantiv-preview.mp4*", async route => {
    await held;
    await route.continue();
  });
  try {
    const request = page.waitForRequest("**/media/quantiv-preview.mp4*");
    await page.goto("/#work", { waitUntil: "domcontentloaded" });
    await request;
    const preview = page.locator('[data-preview="quantiv"]');
    await page.getByRole("tab", { name: "Awards", exact: true }).click();
    await expect(preview.locator("video")).not.toHaveAttribute("src", { timeout: 2000 });
    await page.getByRole("tab", { name: "Work", exact: true }).click();
    await expect(preview.locator(".product-browser-poster")).toBeVisible();
  } finally { release(); }
  await expect(page.locator('[data-preview="quantiv"] video')).toHaveAttribute("data-frame-ready", "true");
});

test("one poster covers the recording until its first frame, including when enlarged", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#work");
  const preview = await openProductRecording(page, "fdre");
  const inlinePoster = preview.locator(".product-browser-poster");
  await expect(inlinePoster).toBeVisible();
  const original = (await inlinePoster.elementHandle())!;
  await preview.getByRole("button", { name: "Expand FDRE preview", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "FDRE enlarged preview", exact: true });
  const modalPoster = dialog.locator(".product-browser-poster");
  expect(await modalPoster.evaluate((node, before) => node === before, original)).toBe(true);
  await expect(modalPoster).toBeVisible();
  expect(await dialog.locator("video").evaluate((node: HTMLVideoElement) => node.paused && node.currentTime === 0)).toBe(true);
  await dialog.getByRole("button", { name: "Play FDRE demo", exact: true }).click();
  await expect(modalPoster).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(inlinePoster).toBeHidden();
});
