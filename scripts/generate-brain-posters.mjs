import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));
const modules = Object.fromEntries(await Promise.all(
  ["brain-assets", "brain-particles", "brain-layout", "brain-atlas-source", "brain-renderer"].map(async name => {
    const source = await readFile(new URL(`../components/hero/${name}.ts`, import.meta.url), "utf8");
    return [name, ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText];
  }),
));

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.evaluate(modules => {
    const cache = {};
    window.require = name => {
      name = name.replace("./", "");
      if (!cache[name]) {
        const compiled = { exports: {} };
        cache[name] = compiled;
        new Function("exports", "module", "require", modules[name])(compiled.exports, compiled, window.require);
      }
      return cache[name].exports;
    };
  }, modules);
  const paths = await page.evaluate(() => window.require("brain-assets").BRAIN_ASSET_PATH);
  const layout = new URL("../components/hero/brain-atlas.json", import.meta.url);
  // Re-encode the shipped glyphs without changing the font, tile positions,
  // or cached 1x assets. Regenerate both sizes normally for new artwork.
  const retinaOnly = process.argv.includes("--retina-from-v3");
  const atlas = retinaOnly ? {
    source: await readFile(new URL("../public/images/brain/v3/atlas-2x.webp", import.meta.url)),
    tiles: JSON.parse(await readFile(layout, "utf8")),
  } : await page.evaluate(() => {
    const { image, tiles } = window.require("brain-atlas-source").createBrainAtlas();
    return { source: image.toDataURL(), width: image.width, tiles };
  });
  const source = retinaOnly ? atlas.source : Buffer.from(atlas.source.split(",")[1], "base64");
  const original = retinaOnly ? source : await sharp(source).webp({ quality: 85, alphaQuality: 100, effort: 6 }).toBuffer();

  // Render posters with the same compressed sheet and source rectangles as the page.
  for (const scale of retinaOnly ? [2] : [1, 2]) {
    const output = new URL(`../public${paths[scale]}/`, import.meta.url);
    await mkdir(output, { recursive: true });
    const sheet = scale === 1
      ? await sharp(original).resize(atlas.width / 2).webp({ quality: 76, alphaQuality: 65, effort: 6 }).toBuffer()
      : await sharp(source).webp({ quality: 80, alphaQuality: 70, effort: 6 }).toBuffer();
    const frames = await page.evaluate(async ({ tiles, url, scale }) => {
      const { ASSEMBLY_DURATION, BRAIN_WIDTH, BRAIN_HEIGHT } = window.require("brain-particles");
      const image = new Image();
      image.src = url;
      await image.decode();

      // Guard against clipping or bleeding into adjacent slots if the font changes.
      const check = document.createElement("canvas");
      check.width = image.width;
      check.height = image.height;
      const context = check.getContext("2d");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      for (const tile of tiles) {
        const w = tile.width * scale, h = tile.height * scale;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (x && x < w - 1 && y && y < h - 1) continue;
            const offset = (tile.y * scale + y) * image.width + tile.x * scale + x;
            if (pixels[4 * offset + 3]) throw new Error(`Digit touches edge of tile ${tile.index}`);
          }
        }
      }

      const canvas = document.createElement("canvas");
      canvas.style.width = `${BRAIN_WIDTH * scale}px`;
      canvas.style.height = `${BRAIN_HEIGHT * scale}px`;
      document.body.append(canvas);
      const renderer = window.require("brain-renderer").createBrainRenderer(canvas, canvas.getContext("2d"), { image, scale, tiles });
      renderer.resize();
      const flattened = document.createElement("canvas");
      flattened.width = canvas.width;
      flattened.height = canvas.height;
      const flatContext = flattened.getContext("2d");
      const frames = {};
      for (const [name, time] of [["rain", 0], ["still", ASSEMBLY_DURATION]]) {
        renderer.draw(time);
        flatContext.fillStyle = "#14202c";
        flatContext.fillRect(0, 0, flattened.width, flattened.height);
        flatContext.drawImage(canvas, 0, 0);
        frames[name] = scale === 1 ? flattened.toDataURL("image/webp", .78) : flattened.toDataURL();
      }
      canvas.remove();
      return frames;
    }, { tiles: atlas.tiles, url: `data:image/webp;base64,${sheet.toString("base64")}`, scale });
    await writeFile(new URL(`atlas-${scale}x.webp`, output), sheet);
    for (const [name, data] of Object.entries(frames)) {
      const frame = Buffer.from(data.split(",")[1], "base64");
      const poster = scale === 1 ? frame : await sharp(frame).webp({ quality: 80, effort: 6 }).toBuffer();
      await writeFile(new URL(`${name}-${scale}x.webp`, output), poster);
    }
  }
  if (!retinaOnly) await writeFile(layout, JSON.stringify(atlas.tiles) + "\n");
} finally {
  await browser.close();
}
