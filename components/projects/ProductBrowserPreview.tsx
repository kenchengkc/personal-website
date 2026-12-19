"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react";
import { galleryPreviews } from "@/data/gallery-previews";
import { ArtworkWindow } from "./ArtworkWindow";
import { useFullPreview, usePageVisible, useReducedMotion } from "./playback-preferences";

const products = {
  quantiv: {
    name: "Quantiv", domain: "usequantiv.com", url: "https://usequantiv.com",
    description: "Quantiv compares Broadcom’s 7.2% forecast, the 12.8% move implied by options and the actual 2.0% rise.",
  },
  fdre: {
    name: "FDRE", domain: "thefdre.com", url: "https://thefdre.com",
    description: "FDRE highlights changes to the iPhone lineup in Apple’s 2024 and 2025 annual reports.",
  },
} as const;

// Keep decoders warm through quick scrolls and category switches.
const releaseAfterMs = 10_000;

function revealPresentedFrame(player: HTMLVideoElement, savedFrame: HTMLCanvasElement | null) {
  const reveal = () => {
    if (player.readyState < 2 || player.seeking) return;
    player.dataset.frameReady = "true";
    if (savedFrame?.width) savedFrame.width = 0;
  };
  const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(reveal));
  // A loaded/playing event can precede the first presented frame. Keep the
  // poster over each player until the browser can actually show its video.
  // A paused seek may have already presented its only frame, so it cannot
  // depend on another video-frame callback. Allow the decoded seek one paint.
  if (player.paused && player.readyState >= 2 && !player.seeking) afterPaint();
  else if (typeof player.requestVideoFrameCallback === "function") player.requestVideoFrameCallback(reveal);
  else if (player.readyState >= 2) afterPaint();
}

export function ProductBrowserPreview({ kind }: { kind: keyof typeof products }) {
  const product = products[kind];
  const source = `/media/${kind}-preview.mp4`;
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const savedFrame = useRef<HTMLCanvasElement>(null);
  const resumeTime = useRef(0);
  const [inView, setInView] = useState(false);
  const [intent, setIntent] = useState<"auto" | "play" | "pause">("auto");
  const [playing, setPlaying] = useState(false);
  const fullPreview = useFullPreview(root);
  const reducedMotion = useReducedMotion(false);
  const visible = usePageVisible();
  const autoplay = intent === "play" || (intent === "auto" && !reducedMotion);
  const shouldPlay = inView && visible && autoplay;

  useEffect(() => {
    const player = video.current!;
    const windowElement = player.closest("dialog")!;
    let releaseTimer: number | undefined;
    function releaseRecording() {
      const still = savedFrame.current;
      if (!player.paused || !still) return;
      if (player.readyState >= 1) resumeTime.current = player.currentTime;
      // Keep one full-resolution frame, or leave the existing poster in place
      // if the recording is still loading.
      if (player.readyState >= 2 && !player.seeking) {
        const context = still.getContext("2d");
        if (!context) return;
        still.width = player.videoWidth;
        still.height = player.videoHeight;
        context.drawImage(player, 0, 0);
      }
      delete player.dataset.frameReady;
      // A browser may ignore preload="none" and refill the decoder on load().
      player.preload = "none";
      player.removeAttribute("src");
      player.load();
    }
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(releaseTimer);
      // Start buffering as the edge appears. Playback still waits for a
      // quarter of the window, and an offscreen page load fetches no video.
      if (entry.intersectionRatio > 0 && visible) {
        if (autoplay) {
          player.preload = "metadata";
          if (!player.hasAttribute("src")) player.src = source;
        }
      } else if (player.readyState > 0 || player.networkState === HTMLMediaElement.NETWORK_LOADING || player.preload !== "none") {
        releaseTimer = window.setTimeout(releaseRecording, releaseAfterMs);
      }
      setInView(visible && entry.intersectionRatio >= .25);
    }, { threshold: [.001, .25] });
    observer.observe(windowElement);
    return () => {
      window.clearTimeout(releaseTimer);
      observer.disconnect();
    };
  }, [visible, autoplay, source]);

  useEffect(() => {
    const player = video.current!;
    if (shouldPlay) {
      // A browser may decline automatic playback; the explicit play control remains available.
      void player.play().catch(() => {});
    } else {
      player.pause();
    }
    return () => player.pause();
  }, [shouldPlay]);

  function showFrame(event: SyntheticEvent<HTMLVideoElement>) {
    revealPresentedFrame(event.currentTarget, savedFrame.current);
  }

  function pause() {
    video.current?.pause();
    setIntent("pause");
  }

  function play(restart = false) {
    const player = video.current!;
    if (!player.hasAttribute("src")) player.src = source;
    if (restart) {
      resumeTime.current = 0;
      player.currentTime = 0;
    }
    setIntent("play");
    // Keep an explicit click in the browser's user-activation event, including
    // retrying when it declined an earlier automatic playback request.
    if (inView && visible) void player.play().catch(() => {});
  }

  const thumbnail = galleryPreviews[kind];
  return <div ref={root} className="product-browser-preview" data-preview={kind} data-playing={playing}
    role="figure" aria-label={`${product.name} recorded product demo`}>
    <ArtworkWindow name={product.name} title={product.domain} study={kind === "quantiv" ? kind : undefined}>
      <div className="product-browser-body">
        <div className="product-browser-screen">
          <video
            ref={video}
            src={source}
            preload="none"
            muted
            playsInline
            loop
            aria-label={product.description}
            onLoadStart={event => { delete event.currentTarget.dataset.frameReady; }}
            onLoadedMetadata={event => {
              if (resumeTime.current > 0) event.currentTarget.currentTime = resumeTime.current;
              showFrame(event);
            }}
            onLoadedData={showFrame}
            onSeeked={showFrame}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- Both sizes are pre-encoded frames of the recording. */}
          <img
            className="product-browser-poster"
            src={fullPreview ? `/media/${kind}-preview-poster.jpg` : thumbnail}
            style={fullPreview ? { background: `center / contain no-repeat url(${thumbnail})` } : undefined}
            width={1000} height={680} alt=""
            decoding={fullPreview ? "async" : "sync"}
          />
          <canvas ref={savedFrame} width={0} height={0} aria-hidden="true" />
        </div>
        <div className="product-browser-footer">
          <div className="product-browser-controls">
            <button type="button" aria-label={`${playing ? "Pause" : "Play"} ${product.name} demo`} onClick={() => playing ? pause() : play()}>
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
            </button>
            <button type="button" aria-label={`Replay ${product.name} demo`} onClick={() => play(true)}><RotateCcw size={13} aria-hidden="true" /></button>
            <span className="product-browser-caption">Recorded demo</span>
          </div>
          <a href={product.url} target="_blank" rel="noopener noreferrer">Open {product.name}<ArrowUpRight size={13} aria-hidden="true" /></a>
        </div>
      </div>
    </ArtworkWindow>
  </div>;
}
