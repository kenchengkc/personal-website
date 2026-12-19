import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const assets = new URL("../public/", import.meta.url);
const output = new URL("../data/gallery-previews.ts", import.meta.url);

// Keep the inventory and both ends of the clip in the first strip. The
// remaining strips are only needed while tracking the object in motion.
const source = sharp(fileURLToPath(new URL("media/embers-walkthrough.webp", assets)));
const { width, height } = await source.metadata();
const frameWidth = width / 5, frameHeight = height / 4;
const order = [0, 1, 18, 19, ...Array.from({ length: 16 }, (_, i) => i + 2)];
const strips = [];
for (let row = 0; row < 5; row++) {
  const frames = await Promise.all(order.slice(row * 4, row * 4 + 4).map(async (index, col) => ({
    left: col * frameWidth, top: 0,
    input: await source.clone().extract({
      left: index % 5 * frameWidth, top: Math.floor(index / 5) * frameHeight,
      width: frameWidth, height: frameHeight,
    }).png().toBuffer(),
  })));
  const strip = await sharp({ create: { width: frameWidth * 4, height: frameHeight, channels: 3, background: "black" } })
    .composite(frames).webp({ quality: row === 0 ? 99 : 93, effort: 6 }).toBuffer();
  await writeFile(new URL(`media/embers-${row}.webp`, assets), strip);
  strips.push({ input: strip, top: row * frameHeight, left: 0 });
}
// The embedded preview covers every frame even if a strip arrives late.
const embers = await sharp({ create: { width: frameWidth * 4, height: frameHeight * 5, channels: 3, background: "black" } })
  .composite(strips).png().toBuffer();

const previews = {};
for (const [name, source, width] of [
  ["quantiv", "media/quantiv-preview-poster.jpg", 288],
  ["fdre", "media/fdre-preview-poster.jpg", 288],
  ["embers", embers, 256],
  ["pressure", "media/research/f1-optimized-pressure.webp", 160],
  ["velocity", "media/research/f1-optimized-velocity.webp", 160],
  ["usaco", "images/usaco/usaco-logo.png", 216],
  ["tree", "images/awards/usaco-platinum-tree.webp", 78],
  ["medal", "images/awards/cwsf-gold-medal-v2.webp", 34],
]) {
  const image = await sharp(Buffer.isBuffer(source) ? source : fileURLToPath(new URL(source, assets)))
    .resize(width)
    .webp({ quality: 52, effort: 6 })
    .toBuffer();
  previews[name] = `data:image/webp;base64,${image.toString("base64")}`;
}

await writeFile(output, `// Generated with node scripts/generate-gallery-previews.mjs
export const galleryPreviews = ${JSON.stringify(previews, null, 2)} as const;
`);
