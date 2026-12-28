// Version each density separately so updates don't evict the other from cache.
export const BRAIN_ASSET_PATH = { 1: "/images/brain/v4", 2: "/images/brain/v5" } as const;
export type AtlasScale = 1 | 2;

// The canvas caps device density at 2x; a 1000px poster covers small phones.
export const SMALL_POSTER_MEDIA = "(max-width: 540px), (max-resolution: 1dppx)";
export const brainPosterMedia = (motion: "reduce" | "no-preference", scale: AtlasScale) => scale === 1
  ? `(prefers-reduced-motion: ${motion}) and (max-width: 540px), (prefers-reduced-motion: ${motion}) and (max-resolution: 1dppx)`
  : `(prefers-reduced-motion: ${motion}) and (min-width: 541px) and (min-resolution: 1.001dppx)`;

// Short phone windows start with the artwork below the fold. Check its real
// bounds after layout and let picture handle rotations even before hydration.
export const DEFER_BRAIN_MEDIA = "(max-width: 980px) and (max-height: 440px)";
export const brainPreloadMedia = (motion: "reduce" | "no-preference", scale: AtlasScale) =>
  brainPosterMedia(motion, scale).split(", ").map(query => `${query} and (not (${DEFER_BRAIN_MEDIA}))`).join(", ");
