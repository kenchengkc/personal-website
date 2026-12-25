import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";

const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const portrait = readFileSync("public/images/profile-photo.jpg");

test("the entire portrait decodes without warnings", async () => {
  // A JPEG can have its end marker even when data is missing inside a scan.
  await sharp(portrait, { failOn: "warning" }).raw().toBuffer();
});

async function checkPortrait(page: Page) {
  const avatar = page.locator(".profile-avatar");
  await expect(avatar).toBeVisible();
  const box = (await avatar.boundingBox())!;
  // Exclude the rounded edge and the page behind it.
  const clip = { x: box.x + box.width / 4, y: box.y + box.height / 4, width: box.width / 2, height: box.height / 2 };
  const rendered = await page.screenshot({ clip });
  const reference = await page.screenshot({
    clip,
    style: `.profile-avatar > span { background-image: url("data:image/jpeg;base64,${portrait.toString("base64")}") !important; }`,
  });
  expect(rendered.equals(reference), "the visible image should match the checked-in photo").toBe(true);

  // Firefox once painted both images white. The center of the photo measures
  // over 6 bits of brightness variation, versus 0 for a flat fill and under 4 for KC.
  const { entropy } = await sharp(rendered).stats();
  expect(entropy, "the portrait should contain photographic detail").toBeGreaterThan(4);
  return box;
}

for (const [path, width, deviceScaleFactor, javaScriptEnabled] of [
  ["/", 1440, 1, true],
  ["/", 1440, 2, false],
  ["/", 390, 3, true],
  ["/projects/quantiv", 320, 2, false],
  ["/projects/aster", 1440, 1, true],
  ["/projects/mlflow", 390, 2, true],
] as const) {
  test(`portrait and KC fallback on ${path} at ${width}px and ${deviceScaleFactor}x`, async ({ browser }) => {
    const options = { javaScriptEnabled, deviceScaleFactor, viewport: { width, height: 900 }, reducedMotion: "reduce" as const };
    const page = await browser.newPage(options);
    // Routing disables the HTTP cache. Keep normal reloads unmodified and
    // simulate a placeholder response only in the no-JavaScript cases.
    if (!javaScriptEnabled) {
      await page.route(/profile-photo\.jpg/, route => route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="white"/></svg>',
      }));
    }
    await page.goto(path);
    const box = await checkPortrait(page);
    await page.reload();
    expect(await checkPortrait(page)).toEqual(box);
    await page.close();

    const blocked = await browser.newPage(options);
    await blocked.route(url => url.pathname === path, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": "img-src 'none'" } });
    });
    await blocked.goto(path);
    const initials = blocked.getByText("KC", { exact: true });
    expect(await initials.boundingBox()).toEqual(box);
    const fallback = await initials.screenshot();
    // The initials may be present in the DOM but obscured by an opaque layer.
    const withoutText = await initials.screenshot({ style: ".profile-avatar { color: transparent !important; }" });
    expect(fallback.equals(withoutText), "KC should be painted when images are blocked").toBe(false);
    await blocked.close();
  });
}
