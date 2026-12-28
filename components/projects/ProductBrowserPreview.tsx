"use client";

import { mediaUrl } from "@/lib/media";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react";
import { galleryPreviews } from "@/data/gallery-previews";
import { ArtworkWindow } from "./ArtworkWindow";
import { useRecordingPlayback } from "./RecordingGrid";
import { useFullPreview, useReducedMotion } from "./playback-preferences";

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
  // WebKit may start a request even with preload="none". Attach the URL
  // only when this player wins playback or the visitor explicitly presses Play.
  player.src = source;
  // Set the start position before playback can present frame zero.
  if (time > 0) player.currentTime = time;
}

export function ProductBrowserPreview({ kind }: { kind: keyof typeof products }) {
  const product = products[kind];
  const source = mediaUrl(`/media/${kind}-preview.mp4`);
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const savedFrame = useRef<HTMLCanvasElement>(null);
  const resumeTime = useRef(0);
  const cancelPresentation = useRef<(() => void) | null>(null);
  const { mode, requestPlay } = useRecordingPlayback(kind);
  const [intent, setIntent] = useState<"auto" | "play" | "pause">("auto");
  const [playing, setPlaying] = useState(false);
  const fullPreview = useFullPreview(root);
  const reducedMotion = useReducedMotion(false);
  const autoplay = intent === "play" || (intent === "auto" && !reducedMotion);
  const shouldPlay = mode === "play" && autoplay;

  useEffect(() => {
    const player = video.current!;
    if (mode === "play" || mode === "buffer") {
      if (autoplay) {
        player.preload = "metadata";
        restoreRecording(player, source, resumeTime.current);
      }
      return;
    }
    if (player.preload === "none" && player.networkState !== HTMLMediaElement.NETWORK_LOADING && !player.readyState) return;

    let cancelled = false;
    async function releaseRecording() {
      const still = savedFrame.current;
      if (!player.paused || !still) return;
      // A return can be interrupted before the seek finishes. Keep the previous
      // capture in that case, including its timestamp.
      if (player.dataset.frameReady && player.readyState >= 2 && !player.seeking) {
        const { pixels, time } = await copyFrame(player);
        if (cancelled || !player.paused) return;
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
    // In two columns both recordings can stay in view. Limit how long
    // their decoders overlap, but keep the longer grace period for swipes.
    const releaseAfterMs = window.matchMedia("(max-width: 720px)").matches ? 800 : 200;
    const timer = window.setTimeout(releaseRecording, releaseAfterMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, autoplay, source]);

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
    requestPlay(player);
    if (restart) {
      resumeTime.current = 0;
      player.currentTime = 0;
    }
    restoreRecording(player, source, resumeTime.current);
    setIntent("play");
    // Keep an explicit click in the browser's user-activation event, including
    // retrying when it declined an earlier automatic playback request.
    void player.play().catch(() => {});
  }

  const thumbnail = galleryPreviews[kind];
  return <div ref={root} className="product-browser-preview" data-preview={kind} data-playing={playing}
    role="figure" aria-label={`${product.name} recorded product demo`}>
    <ArtworkWindow name={product.name} title={product.domain} study={kind === "quantiv" ? kind : undefined}>
      <div className="product-browser-body">
        <div className="product-browser-screen">
          <video
            ref={video}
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
            src={fullPreview ? mediaUrl(`/media/${kind}-preview-poster.jpg`) : thumbnail}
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
