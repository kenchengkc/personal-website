// Build-time artwork generation. The browser only loads the resulting atlas.
import { createBrainParticles } from "./brain-particles";
import { ATLAS_COLUMNS, ATLAS_SCALE, COLUMNS, LEFT, PADDING, ROWS, SEGMENT_HEIGHT, STRAND_WIDTH, TILE_HEIGHT, TILE_WIDTH, segments } from "./brain-layout";

export function createBrainAtlas() {
  const image = document.createElement("canvas");
  const context = image.getContext("2d")!;
  const particles = createBrainParticles(context);
  const tileWidth = TILE_WIDTH * ATLAS_SCALE;
  const tileHeight = TILE_HEIGHT * ATLAS_SCALE;
  image.width = ATLAS_COLUMNS * tileWidth;
  image.height = Math.ceil(segments.length / ATLAS_COLUMNS) * tileHeight;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const occupied = new Set<number>();
  for (const particle of particles) {
    const column = Math.min(COLUMNS - 1, Math.max(0, Math.floor((particle.x - LEFT) / STRAND_WIDTH)));
    const row = Math.min(ROWS - 1, Math.max(0, Math.floor(particle.y / SEGMENT_HEIGHT)));
    const segment = row * COLUMNS + column;
    occupied.add(segment);
    context.font = `${particle.weight} ${particle.size * ATLAS_SCALE}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    context.fillStyle = particle.color;
    context.globalAlpha = particle.alpha;
    context.fillText(
      particle.char,
      (segment % ATLAS_COLUMNS) * tileWidth + (particle.x - segments[segment].x + PADDING) * ATLAS_SCALE,
      Math.floor(segment / ATLAS_COLUMNS) * tileHeight + (particle.y - segments[segment].y + PADDING) * ATLAS_SCALE,
    );
  }
  return packStrands(image, context, [...occupied]);
}

// Trim the transparent parts of each strand once at build time. Keep all
// coordinates in 1x units so the two sheets share the same layout.
function packStrands(source: HTMLCanvasElement, context: CanvasRenderingContext2D, occupied: number[]) {
  const scale = ATLAS_SCALE;
  const pixels = context.getImageData(0, 0, source.width, source.height).data;
  const tiles = occupied.map(index => {
    const x0 = index % ATLAS_COLUMNS * TILE_WIDTH;
    const y0 = Math.floor(index / ATLAS_COLUMNS) * TILE_HEIGHT;
    let left = TILE_WIDTH, right = -1, top = TILE_HEIGHT, bottom = -1;
    for (let y = 0; y < TILE_HEIGHT * scale; y++) {
      for (let x = 0; x < TILE_WIDTH * scale; x++) {
        const offset = (y0 * scale + y) * source.width + x0 * scale + x;
        if (!pixels[offset * 4 + 3]) continue;
        left = Math.min(left, Math.floor(x / scale));
        top = Math.min(top, Math.floor(y / scale));
        right = Math.max(right, Math.floor(x / scale));
        bottom = Math.max(bottom, Math.floor(y / scale));
      }
    }
    // Leave room for the resize filter and fractional-pixel motion.
    const border = 2;
    return {
      index, x: 0, y: 0,
      dx: left - border - PADDING, dy: top - border - PADDING,
      width: right - left + 1 + 2 * border, height: bottom - top + 1 + 2 * border,
    };
  });

  // Fill rows tallest first without changing the original painting order.
  const width = 768;
  let x = 0, y = 0, rowHeight = 0;
  for (const tile of [...tiles].sort((a, b) => b.height - a.height)) {
    if (x + tile.width > width) {
      x = 0;
      y += rowHeight;
    }
    if (x === 0) rowHeight = tile.height;
    tile.x = x;
    tile.y = y;
    x += tile.width;
  }

  const image = document.createElement("canvas");
  image.width = width * scale;
  image.height = (y + rowHeight) * scale;
  const target = image.getContext("2d")!;
  for (const tile of tiles) {
    const sx = tile.index % ATLAS_COLUMNS * TILE_WIDTH + PADDING + tile.dx;
    const sy = Math.floor(tile.index / ATLAS_COLUMNS) * TILE_HEIGHT + PADDING + tile.dy;
    const w = tile.width * scale, h = tile.height * scale;
    target.drawImage(source, sx * scale, sy * scale, w, h, tile.x * scale, tile.y * scale, w, h);
  }
  return { image, tiles };
}
