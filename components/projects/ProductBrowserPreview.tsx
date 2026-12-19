"use client";

import { useEffect, useRef, useState } from "react";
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

// Ignore a quick reversal or a brief tab switch. Otherwise keep just the last frame.
const releaseAfterMs = 800;

async function copyFrame(player: HTMLVideoElement) {
  let time = player.currentTime;
  if (typeof VideoFrame === "undefined") return { time };
  let frame: VideoFrame | undefined;
  try {
    // The playback clock can be a frame ahead of the picture on screen.
    // Copy its pixels without allocating another GPU texture on every exit.
    frame = new VideoFrame(player);
    time = frame.timestamp / 1e6;
    const pixels = new ImageData(frame.displayWidth, frame.displayHeight);
    const layout = await frame.copyTo(pixels.data, { format: "RGBA" });
    if (layout.length === 1 && layout[0].stride === pixels.width * 4) {
      return { pixels, time };
    }
  } catch {
    // Some decoders only expose their native pixel format. Use drawImage below.
  } finally {
    frame?.close();
  }
  return { time };
}

function restoreRecording(player: HTMLVideoElement, source: string, time: number) {
  if (player.hasAttribute("src")) return;
  player.src = source;
  // Set the start position before playback can present frame zero.
  player.currentTime = time;
}

export function ProductBrowserPreview({ kind }: { kind: keyof typeof products }) {
  const product = products[kind];
  const source = `/media/${kind}-preview.mp4`;
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const savedFrame = useRef<HTMLCanvasElement>(null);
  const resumeTime = useRef(0);
  const cancelPresentation = useRef<(() => void) | null>(null);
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
    const screen = player.parentElement!;
    let releaseTimer: number | undefined;
    function cancelRelease() {
      window.clearTimeout(releaseTimer);
      releaseTimer = undefined;
    }
    async function releaseRecording() {
      const still = savedFrame.current;
      const timer = releaseTimer;
      if (!player.paused || !still) return;
      // A return can be interrupted before the seek finishes. Keep the previous
      // capture in that case, including its timestamp.
      if (player.dataset.frameReady && player.readyState >= 2 && !player.seeking) {
        const { pixels, time } = await copyFrame(player);
        if (timer !== releaseTimer || !player.paused) return;
        const context = still.getContext("2d", { alpha: false, willReadFrequently: true });
        if (!context) return;
        still.width = player.videoWidth;
        still.height = player.videoHeight;
        if (pixels) context.putImageData(pixels, 0, 0);
        else context.drawImage(player, 0, 0);
        resumeTime.current = time;
      }
      cancelPresentation.current?.();
      cancelPresentation.current = null;
      delete player.dataset.frameReady;
      player.preload = "none";
      player.removeAttribute("src");
      player.load();
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelRelease();
      // Start buffering as the edge appears. Playback still waits for a
      // quarter of the recording, and an offscreen page load fetches no video.
      if (visible && entry.intersectionRatio >= .001) {
        if (autoplay) {
          player.preload = "metadata";
          restoreRecording(player, source, resumeTime.current);
        }
      } else if (player.readyState > 0 || player.networkState === HTMLMediaElement.NETWORK_LOADING || player.preload !== "none") {
        releaseTimer = window.setTimeout(releaseRecording, releaseAfterMs);
      }
      setInView(visible && entry.intersectionRatio >= .25);
    }, { threshold: [.001, .25] });
    observer.observe(screen);
    return () => {
      cancelRelease();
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

  useEffect(() => () => cancelPresentation.current?.(), []);

  function showFrame() {
    const player = video.current!;
    if (player.seeking || player.readyState < 2 || player.dataset.frameReady) return;
    function reveal() {
      cancelPresentation.current = null;
      if (player.seeking || player.readyState < 2) return;
      player.dataset.frameReady = "true";
      if (savedFrame.current?.width) savedFrame.current.width = 0;
    }
    cancelPresentation.current?.();
    if (!player.paused && typeof player.requestVideoFrameCallback === "function") {
      const id = player.requestVideoFrameCallback(reveal);
      cancelPresentation.current = () => player.cancelVideoFrameCallback(id);
    } else {
      // Paused seeks may have already presented their only frame.
      let id = requestAnimationFrame(() => { id = requestAnimationFrame(reveal); });
      cancelPresentation.current = () => cancelAnimationFrame(id);
    }
  }

  function pause() {
    video.current?.pause();
    setIntent("pause");
  }

  function play(restart = false) {
    const player = video.current!;
    if (restart) {
      resumeTime.current = 0;
      player.currentTime = 0;
    }
    restoreRecording(player, source, resumeTime.current);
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
            onLoadedData={showFrame}
            onSeeked={showFrame}
            onPlay={() => setPlaying(true)}
            onPause={() => { setPlaying(false); showFrame(); }}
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
