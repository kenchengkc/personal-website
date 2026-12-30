import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { loadProfilePhoto } from "../components/ProfileAvatar";

const portrait = readFileSync("public/images/profile-photo.jpg");

test("the entire portrait decodes without warnings", async () => {
  await sharp(portrait, { failOn: "warning" }).raw().toBuffer();
});

test("a truncated portrait never covers KC, even with a JPEG end marker", async ({}, testInfo) => {
  const file = testInfo.outputPath("truncated.jpg");
  const partial = portrait.subarray(0, Math.floor(portrait.length * 0.75));
  await writeFile(file, partial);
  expect(await loadProfilePhoto(file)).toBeNull();

  await writeFile(file, Buffer.concat([partial, Buffer.from([0xff, 0xd9])]));
  expect(await loadProfilePhoto(file)).toBeNull();
});

async function portraitClip(page: Page) {
  const avatar = page.locator(".profile-avatar");
  await expect(avatar).toBeVisible();
  const box = (await avatar.boundingBox())!;
  // Exclude the rounded edge and the page behind it.
  const clip = { x: box.x + box.width / 4, y: box.y + box.height / 4, width: box.width / 2, height: box.height / 2 };
  return { box, clip };
}

async function checkPortrait(page: Page) {
  const { box, clip } = await portraitClip(page);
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

test("the mobile portrait renders without JavaScript or a network image", async ({ browser }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  // Restrict only this document. WebKit can cache an aborted JPEG across reloads.
  await page.route(url => url.pathname === "/", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": "img-src data:" } });
  }, { times: 1 });
  await page.goto("/");
  await expect(page.locator(".hero-copy h1")).toBeVisible();
  const { clip, box } = await portraitClip(page);
  const preview = await page.screenshot({ clip });
  expect((await sharp(preview).stats()).entropy).toBeGreaterThan(4);

  await page.reload();
  expect(await checkPortrait(page)).toEqual(box);
  await page.close();
});

for (const [path, width, deviceScaleFactor, javaScriptEnabled] of [
  ["/", 1440, 1, true],
  ["/", 1440, 2, false],
  ["/", 390, 3, true],
  ["/projects/revision-index", 390, 2, true],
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
