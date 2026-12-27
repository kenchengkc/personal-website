import tiles from "./brain-atlas.json";
import { BRAIN_ASSET_PATH, type AtlasScale } from "./brain-assets";

export const atlasUrl = (scale: AtlasScale) => `${BRAIN_ASSET_PATH[scale]}/atlas-${scale}x.webp`;

export async function loadBrainAtlas(scale: AtlasScale, pending?: Promise<Response | null>) {
  // Only the canvas uses these pixels. Decode one owned bitmap without also
  // filling the browser's display-image cache with the full sheet.
  const response = await (pending ?? fetch(atlasUrl(scale)));
  if (!response?.ok) throw new Error("Brain atlas request failed");
  const image = await createImageBitmap(await response.blob());
  return { image, scale, tiles };
}
