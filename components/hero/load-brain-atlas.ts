import tiles from "./brain-atlas.json";
import { BRAIN_ASSET_PATH, type AtlasScale } from "./brain-assets";

export async function loadBrainAtlas(scale: AtlasScale) {
  // Only the canvas uses these pixels. Decode one owned bitmap without also
  // filling the browser's display-image cache with the full sheet.
  const response = await fetch(`${BRAIN_ASSET_PATH}/atlas-${scale}x.webp`);
  if (!response.ok) throw new Error(`Brain atlas request failed (${response.status})`);
  const image = await createImageBitmap(await response.blob());
  return { image, scale, tiles };
}
