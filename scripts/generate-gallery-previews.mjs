import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const assets = new URL("../public/", import.meta.url);
const output = new URL("../data/gallery-previews.ts", import.meta.url);

// Embedded previews must be ready even if a tab opens before any media arrives.
// Keep the whole Embers sheet so the tracking box always matches the frame.
const previews = {};
for (const [name, source, width] of [
  ["quantiv", "media/quantiv-preview-poster.jpg", 288],
  ["fdre", "media/fdre-preview-poster.jpg", 288],
  ["embers", "media/embers-walkthrough.webp", 320],
  ["pressure", "media/research/f1-optimized-pressure.webp", 160],
  ["velocity", "media/research/f1-optimized-velocity.webp", 160],
  ["usaco", "images/usaco/usaco-logo.png", 216],
  ["tree", "images/awards/usaco-platinum-tree.webp", 78],
  ["medal", "images/awards/cwsf-gold-medal-v2.webp", 34],
]) {
  const image = await sharp(fileURLToPath(new URL(source, assets)))
    .resize(width)
    .webp({ quality: 52, effort: 6 })
    .toBuffer();
  previews[name] = `data:image/webp;base64,${image.toString("base64")}`;
}

await writeFile(output, `// Generated with node scripts/generate-gallery-previews.mjs
export const galleryPreviews = ${JSON.stringify(previews, null, 2)} as const;
`);
