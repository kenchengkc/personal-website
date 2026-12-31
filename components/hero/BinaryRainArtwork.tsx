"use client";

import { useEffect, useRef, useState } from "react";
import { EarlyFetch, takeRequest, type EarlyRequest } from "@/components/EarlyFetch";
import { ASSEMBLY_DURATION, BRAIN_HEIGHT, BRAIN_WIDTH } from "./brain-particles";
import { LOOP_HEIGHT } from "./brain-layout";
import { createBrainRenderer } from "./brain-renderer";
import { atlasUrl, loadBrainAtlas } from "./load-brain-atlas";
import { BRAIN_ASSET_PATH, DEFER_BRAIN_MEDIA, SMALL_POSTER_MEDIA, brainPosterMedia, brainPreloadMedia, rainPoster, type AtlasScale } from "./brain-assets";

const PLAYBACK_RATE = 1.2;
const ASSEMBLY_DELAY_MS = 1000;
const RETURN_MARGIN = 32;
const FRAME_MS = 1000 / 60;
const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function BinaryRainArtwork() {
  const ref = useRef<HTMLDivElement>(null);
  const smallRequest = useRef<EarlyRequest>(null);
  const retinaRequest = useRef<EarlyRequest>(null);
  const stageRef = useRef<HTMLPictureElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(false);
  const [revealPoster, setRevealPoster] = useState(false);

  useEffect(() => {
    const node = ref.current;
    const stage = stageRef.current;
    const early = { 1: smallRequest.current, 2: retinaRequest.current };
    const canvas = canvasRef.current;
    if (!node || !stage || !canvas) return;

    // A hidden gallery tab can be the destination before its scroll runs.
    // Leave the initial poster alone until the visitor comes back to the intro.
    const hash = window.location.hash.slice(1);
    const target = hash && document.getElementById(hash);
    let pastHero = canvas.getBoundingClientRect().bottom <= 0;
    const jumpsPastHero = target && (node.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (pastHero || jumpsPastHero) {
      node.dataset.phase = "complete";
      const onReturn = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) pastHero = true;
        else if (pastHero) {
          onReturn.disconnect();
          setStill(true);
        }
      }, { rootMargin: "24px 0px 0px" });
      onReturn.observe(canvas);
      return () => onReturn.disconnect();
    }

    const context = canvas.getContext("2d");
    if (!context) return;
    let renderer: ReturnType<typeof createBrainRenderer> | undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shortViewport = window.matchMedia(DEFER_BRAIN_MEDIA);
    let frame = 0;
    let elapsed = 0;
    let rainLeadIn = 0;
    let rainOffset = 0;
    let lastTime = 0;
    let nextFrame = 0;
    let slowDraws = 0;
    let frameInterval = FRAME_MS;
    let visible = false;
    let heroBottom = 0;
    let assembleAt = Infinity;
    let complete = false;
    let disposed = false;
    let activeAtlas: Awaited<ReturnType<typeof loadBrainAtlas>> | undefined;
    let requestedScale: AtlasScale | undefined;
    let stillFrame: HTMLImageElement | undefined;

    function scheduleAssembly() {
      // Hydration can finish after load. Count that time toward the delay.
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      assembleAt = (navigation?.loadEventEnd || performance.now()) + ASSEMBLY_DELAY_MS;
    }

    function discardFrame() {
      if (!stillFrame) return;
      if (stillFrame.src) URL.revokeObjectURL(stillFrame.src);
      stillFrame = undefined;
      canvas!.style.removeProperty("background");
    }

    function showFrame() {
      if (renderer || !stillFrame?.naturalWidth) return;
      canvas!.style.background = `url("${stillFrame.src}") center / 100% 100% no-repeat`;
    }

    // Keep the renderer for instant returns until the compressed image has
    // loaded. Leave decoding to the browser when the frame approaches view.
    function saveFrame() {
      const image = new Image();
      stillFrame = image;
      canvas!.toBlob(blob => {
        if (stillFrame !== image) return;
        if (!blob) return discardFrame();
        image.onerror = () => {
          if (stillFrame === image) discardFrame();
        };
        image.onload = () => {
          if (stillFrame !== image) return;
          activeAtlas?.image.close();
          activeAtlas = undefined;
          renderer = undefined;
          if (window.scrollY < heroBottom + RETURN_MARGIN) showFrame();
        };
        image.src = URL.createObjectURL(blob);
      });
    }

    function prepareRenderer() {
      if (disposed || reducedMotion.matches || document.hidden) return;
      const { width, height, top, bottom } = canvas!.getBoundingClientRect();
      if (bottom <= 0 || (shortViewport.matches && top >= window.innerHeight)) return;
      const rainWidth = Math.max(width, height * BRAIN_WIDTH / BRAIN_HEIGHT);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      // Retain the saved frame during a resize until its replacement is ready.
      if (stillFrame?.naturalWidth === Math.round(width * ratio) && stillFrame.naturalHeight === Math.round(height * ratio)) {
        requestedScale = undefined;
        return;
      }
      const pixels = rainWidth * ratio;
      const scale: AtlasScale = pixels > BRAIN_WIDTH ? 2 : 1;
      if (activeAtlas?.scale === scale) {
        requestedScale = undefined;
        return;
      }
      if (requestedScale === scale) return;
      requestedScale = scale;
      loadBrainAtlas(scale, takeRequest(early[scale])).then(atlas => {
        if (disposed || requestedScale !== scale) return atlas.image.close();
        requestedScale = undefined;
        if (reducedMotion.matches) return atlas.image.close();
        activeAtlas?.image.close();
        activeAtlas = atlas;
        // Start each strand at the exact point reached by the looping poster.
        if (!node!.dataset.ready) {
          const rain = node!.getAnimations({ subtree: true }).find(animation =>
            animation instanceof CSSAnimation && animation.animationName === "intro-rain");
          rainOffset = (rain?.effect?.getComputedTiming().progress ?? 0) * LOOP_HEIGHT;
        }
        renderer = createBrainRenderer(canvas!, context!, atlas, rainOffset);
        node!.dataset.atlasScale = String(scale);
        resize();
        syncAnimation();
      }).catch(() => {
        if (requestedScale === scale) requestedScale = undefined;
        // The matching server-rendered poster remains visible on a load failure.
      });
    }

    function tick(time: number) {
      // Limit redraws on high-refresh displays without slowing the animation.
      if (time < nextFrame - 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const before = performance.now();
      const delta = (lastTime ? time - lastTime : FRAME_MS) * PLAYBACK_RATE;
      const started = time >= assembleAt;
      // Keep the finite transition on time through 10 fps. Bound large stalls
      // and keep the looping rain from jumping when the page first hydrates.
      if (started) elapsed += Math.min(delta, 100 * PLAYBACK_RATE);
      else rainLeadIn += Math.min(delta, Math.max(34, frameInterval * PLAYBACK_RATE));
      lastTime = time;
      complete = elapsed >= ASSEMBLY_DURATION;
      const phase = complete ? "complete" : started ? "assembling" : "raining";
      if (node!.dataset.phase !== phase) node!.dataset.phase = phase;
      renderer!.draw(elapsed, rainLeadIn);
      // Reserve half the frame for scrolling and the rest of the page. Wait
      // for sustained pressure or recovery before switching between 60 and 30.
      const cost = performance.now() - before;
      slowDraws = Math.max(0, Math.min(8, slowDraws + (cost > FRAME_MS / 2 ? 1 : -1)));
      if (slowDraws === 8) frameInterval = 2 * FRAME_MS;
      if (slowDraws === 0) frameInterval = FRAME_MS;
      nextFrame = (time - nextFrame > frameInterval ? time : nextFrame) + frameInterval;
      frame = complete ? 0 : requestAnimationFrame(tick);
    }

    function syncAnimation() {
      if (reducedMotion.matches || canvas!.getBoundingClientRect().bottom <= 0) {
        // Settle once instead of animating behind the gallery.
        if (!complete) {
          complete = true;
          elapsed = ASSEMBLY_DURATION;
          node!.dataset.phase = "complete";
          if (canvas!.width) renderer?.draw(elapsed, rainLeadIn);
        }
      } else {
        prepareRenderer();
        if (renderer && visible && !document.hidden && !complete) {
          if (!frame) frame = requestAnimationFrame(tick);
          return;
        }
      }
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      nextFrame = 0;
    }

    function updateVisibility(resized = false) {
      const bounds = canvas!.getBoundingClientRect();
      const nextVisible = bounds.bottom > 0 && bounds.top < window.innerHeight;
      if (nextVisible && (resized || !visible) && shortViewport.matches) setRevealPoster(true);
      heroBottom = bounds.bottom + window.scrollY;
      if (bounds.bottom <= 0) {
        // Redrawing the small sheet costs less memory than encoding a snapshot.
        if (renderer && activeAtlas?.scale === 2 && canvas!.width) {
          if (!complete) renderer.draw(ASSEMBLY_DURATION);
          saveFrame();
        }
        if (canvas!.width) canvas!.width = 0;
      } else if (!nextVisible && shortViewport.matches) {
        // A pending sheet can finish after rotation. Recreate the backing
        // store at the new density when the canvas actually enters view.
        if (canvas!.width) canvas!.width = 0;
      } else if (!renderer && stillFrame?.naturalWidth) {
        showFrame();
      } else if (renderer && (resized || !canvas!.width)) {
        // The user may beat PNG encoding, or a resize may finish offscreen.
        // Never layer the translucent digits over an earlier snapshot.
        discardFrame();
        if (renderer.resize(stage!.getBoundingClientRect().width)) renderer.draw(elapsed, rainLeadIn);
        if (!node!.dataset.ready) {
          node!.dataset.ready = "true";
          performance.mark("hero-ready");
        }
      }
      // A jump past the entire artwork must settle it even if it was never visible.
      if (visible === nextVisible && (bounds.bottom > 0 || complete)) return;
      visible = nextVisible;
      syncAnimation();
    }

    function handleScroll() {
      if (complete) {
        // A jump back to the intro can paint before the intersection callback.
        if (window.scrollY >= heroBottom + RETURN_MARGIN) {
          if (canvas!.style.backgroundImage) canvas!.style.removeProperty("background");
        } else if (!canvas!.width && !canvas!.style.backgroundImage) {
          if (window.scrollY < heroBottom) updateVisibility();
          else showFrame();
        }
        return;
      }
      updateVisibility();
    }

    function resize() {
      updateVisibility(true);
      prepareRenderer();
    }

    // Moving a window between displays can change density without a resize.
    // Each query stops matching once, so watch the new density on every move.
    let resolution: MediaQueryList;
    function watchResolution() {
      resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      resolution.addEventListener("change", onResolutionChange, { once: true });
    }
    function onResolutionChange() {
      watchResolution();
      resize();
    }

    // A matching sheet can already be in flight. Check the actual canvas
    // dimensions before decoding in case the device has rotated.
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const observer = new IntersectionObserver(() => updateVisibility(), { threshold: [0, 1] });
    observer.observe(canvas);
    if (document.readyState === "complete") scheduleAssembly();
    else window.addEventListener("load", scheduleAssembly, { once: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    reducedMotion.addEventListener("change", syncAnimation);
    document.addEventListener("visibilitychange", syncAnimation);
    watchResolution();
    window.addEventListener("resize", resize);
    document.fonts.ready.then(() => { if (!disposed) resize(); });
    syncAnimation();

    return () => {
      disposed = true;
      activeAtlas?.image.close();
      discardFrame();
      cancelAnimationFrame(frame);
      observer.disconnect();
      resolution.removeEventListener("change", onResolutionChange);
      window.removeEventListener("load", scheduleAssembly);
      window.removeEventListener("scroll", handleScroll);
      resizeObserver.disconnect();
      reducedMotion.removeEventListener("change", syncAnimation);
      document.removeEventListener("visibilitychange", syncAnimation);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div ref={ref} className="hero-binary-art" data-phase="raining" aria-hidden="true">
      {([1, 2] as const).map(scale => <link key={`rain-${scale}`} rel="preload" as="image" href={rainPoster(scale)} media={brainPreloadMedia("no-preference", scale)} fetchPriority="high" />)}
      {([1, 2] as const).map(scale => <link key={`still-${scale}`} rel="preload" as="image" href={`${BRAIN_ASSET_PATH[scale]}/still-${scale}x.webp`} media={brainPreloadMedia("reduce", scale)} fetchPriority="high" />)}
      <picture className="hero-brain-stage" ref={stageRef}>
        {/* Keep the inline preview visible until this short viewport scrolls.
            With scripts disabled the full native poster is always available. */}
        {!still && !revealPoster && <source media={`${DEFER_BRAIN_MEDIA} and (scripting: enabled)`} srcSet={TRANSPARENT_PIXEL} />}
        <source media={still ? SMALL_POSTER_MEDIA : brainPosterMedia("reduce", 1)} srcSet={`${BRAIN_ASSET_PATH[1]}/still-1x.webp`} />
        <source media={still ? undefined : "(prefers-reduced-motion: reduce)"} srcSet={`${BRAIN_ASSET_PATH[2]}/still-2x.webp`} />
        <source media={SMALL_POSTER_MEDIA} srcSet={rainPoster(1)} />
        {/* Native picture URLs match the preload exactly, including on deployed builds. */}
        <img
          className={still ? "hero-brain-poster is-still" : "hero-brain-poster"}
          src={rainPoster(2)}
          alt=""
          width={BRAIN_WIDTH}
          height={BRAIN_HEIGHT}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <EarlyFetch ref={smallRequest} url={atlasUrl(1)} media={brainPreloadMedia("no-preference", 1)} />
      {/* At fractional densities the exact canvas size determines the sheet. */}
      <EarlyFetch ref={retinaRequest} url={atlasUrl(2)} media={`${brainPreloadMedia("no-preference", 2)} and (min-resolution: 2dppx)`} />
      <canvas ref={canvasRef} width={BRAIN_WIDTH} height={BRAIN_HEIGHT} className="hero-brain-canvas" />
    </div>
  );
}
