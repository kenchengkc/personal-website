import { readdir, readFile, writeFile } from "node:fs/promises";

// Preserve each logo's viewBox and colors, including same-named gradients.
const source = new URL("../public/images/skills/", import.meta.url);
const symbols = [];
for (const file of (await readdir(source)).sort()) {
  if (!file.endsWith(".svg")) continue;
  const name = file.slice(0, -4);
  const svg = await readFile(new URL(file, source), "utf8");
  symbols.push(svg.trim()
    .replaceAll('id="', `id="${name}-`)
    .replaceAll("url(#", `url(#${name}-`)
    .replace("<svg ", `<symbol id="${name}" `)
    .replace("</svg>", "</symbol>"));
}

await writeFile(new URL("../skills.svg", source),
  `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join("\n")}\n</svg>\n`);
