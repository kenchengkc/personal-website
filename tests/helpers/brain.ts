import type { Page } from "@playwright/test";

// Hold an unrelated eager image so rain can run without firing window.load.
export async function openDuringRain(page: Page) {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/profile-photo*.jpg*", async route => {
    await pending;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  return release;
}
