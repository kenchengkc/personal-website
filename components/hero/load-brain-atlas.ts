import tiles from "./brain-atlas.json";
import { BRAIN_ASSET_PATH, type AtlasScale } from "./brain-assets";

export async function loadBrainAtlas(scale: AtlasScale) {
  const image = new Image();
  image.decoding = "async";
  image.src = `${BRAIN_ASSET_PATH}/atlas-${scale}x.webp`;
  await image.decode();
  return { image, scale, tiles };
}
