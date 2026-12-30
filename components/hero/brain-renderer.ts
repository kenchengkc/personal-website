import { BRAIN_HEIGHT, BRAIN_WIDTH } from "./brain-particles";
import { segments, wrap } from "./brain-layout";
import type { AtlasScale } from "./brain-assets";
import type tiles from "./brain-atlas.json";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** The falling material and finished brain use the same pre-rendered digits. */
export function createBrainRenderer(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  atlas: { image: CanvasImageSource; scale: AtlasScale; tiles: typeof tiles },
  rainOffset = 0,
) {
  const strands = atlas.tiles.map(({ index, x, y, width, height, dx, dy }) => ({
    segment: segments[index], phase: segments[index].phase + rainOffset,
    sx: x * atlas.scale, sy: y * atlas.scale, sw: width * atlas.scale, sh: height * atlas.scale,
    dx, dy, width, height,
  }));
  let brainScale = 1;
  let brainLeft = 0;
  let brainTop = 0;
  let lastStageWidth: number | undefined;

  function resize(settledWidth?: number) {
    const { width, height } = canvas.getBoundingClientRect();
    // Keep the same pixel density during motion and after settling, avoiding
    // a sharpness jump on the final frame. The pre-rendered atlas supports 2x.
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    const stageWidth = settledWidth === undefined ? undefined : settledWidth * ratio;
    // ResizeObserver and window.resize can report the same size. A fresh
    // renderer still needs its first draw, even on an existing canvas.
    if (stageWidth !== undefined && stageWidth === lastStageWidth &&
        canvas.width === pixelWidth && canvas.height === pixelHeight) return false;
    lastStageWidth = stageWidth;
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    // Match the rain poster's object-fit: cover, including on tall phone frames.
    const rainScale = Math.max(pixelWidth / BRAIN_WIDTH, pixelHeight / BRAIN_HEIGHT);
    const left = (pixelWidth - BRAIN_WIDTH * rainScale) / 2;
    const top = (pixelHeight - BRAIN_HEIGHT * rainScale) / 2;
    context.setTransform(rainScale, 0, 0, rainScale, left, top);

    // The silhouette is centered on y=320. Poster generation uses the original
    // coordinate system; the page fits that artwork to its smaller landing area.
    brainScale = stageWidth === undefined ? 1 : stageWidth / (BRAIN_WIDTH * rainScale);
    brainLeft = (1 - brainScale) * BRAIN_WIDTH / 2;
    brainTop = settledWidth === undefined ? 0 : BRAIN_HEIGHT / 2 - 320 * brainScale;
    return true;
  }

  // The lead-in advances while rain loops, then stays fixed during assembly so
  // every strand continues from its current position when the threshold is met.
  function draw(elapsed: number, rainLeadIn = 0) {
    context.clearRect(0, 0, BRAIN_WIDTH, BRAIN_HEIGHT);
    context.globalAlpha = 1;
    for (const { segment, phase, sx, sy, sw, sh, dx, dy, width, height } of strands) {
      const t = clamp((elapsed - segment.catchAt) / segment.duration);
      const gather = smooth(t);
      const tileScale = 1 + (brainScale - 1) * gather;
      let y: number;
      if (elapsed < segment.catchAt) {
        y = wrap(phase + (rainLeadIn + elapsed) * segment.speed);
      } else {
        // Match the falling speed when captured, then ease to a zero-speed landing.
        // No wrapping or image replacement occurs once a piece begins gathering.
        const t2 = t * t;
        const t3 = t2 * t;
        const caughtY = wrap(phase + (rainLeadIn + segment.catchAt) * segment.speed);
        y = (2 * t3 - 3 * t2 + 1) * caughtY
          + (-2 * t3 + 3 * t2) * (brainTop + segment.y * brainScale)
          + (t3 - 2 * t2 + t) * segment.speed * segment.duration;
      }
      const x = segment.rainX + (brainLeft + segment.x * brainScale - segment.rainX) * gather
        + Math.sin(Math.PI * gather) * segment.drift;
      context.drawImage(atlas.image, sx, sy, sw, sh,
        x + dx * tileScale, y + dy * tileScale, width * tileScale, height * tileScale);
    }
  }

  return { resize, draw };
}
