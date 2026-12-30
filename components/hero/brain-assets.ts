// Version each density separately so updates don't evict the other from cache.
export const BRAIN_ASSET_PATH = { 1: "/images/brain/v4", 2: "/images/brain/v5" } as const;
export type AtlasScale = 1 | 2;
export const rainPoster = (scale: AtlasScale) => `/images/brain/v6/rain-${scale}x.webp`;

// At the canvas's 2x density cap, 1000px covers both small phones and the
// 486px desktop column. Match intro.css so the preload and picture agree.
const desktopColumn = "(min-width: 1160px) and (min-height: 561px) and (hover: hover) and (pointer: fine)";
export const SMALL_POSTER_MEDIA = `(max-width: 540px), (max-resolution: 1dppx), ${desktopColumn}`;
export const brainPosterMedia = (motion: "reduce" | "no-preference", scale: AtlasScale) => scale === 1
  ? SMALL_POSTER_MEDIA.split(", ").map(query => `(prefers-reduced-motion: ${motion}) and ${query}`).join(", ")
  : `(prefers-reduced-motion: ${motion}) and (min-width: 541px) and (min-resolution: 1.001dppx) and (not (${desktopColumn}))`;

// Short phone windows start with the artwork below the fold. Check its real
// bounds after layout and let picture handle rotations even before hydration.
export const DEFER_BRAIN_MEDIA = "(max-width: 980px) and (max-height: 440px)";
export const brainPreloadMedia = (motion: "reduce" | "no-preference", scale: AtlasScale) =>
  brainPosterMedia(motion, scale).split(", ").map(query => `${query} and (not (${DEFER_BRAIN_MEDIA}))`).join(", ");
