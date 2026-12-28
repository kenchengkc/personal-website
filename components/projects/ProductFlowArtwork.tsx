"use client";

import { mediaUrl } from "@/lib/media";
import localFont from "next/font/local";
import { memo, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { galleryPreviews } from "@/data/gallery-previews";
import { AnimatedArtwork } from "./AnimatedArtwork";
import { ArtworkWindow } from "./ArtworkWindow";
import { useFullPreview } from "./playback-preferences";

const geist = localFont({
  src: "../../app/fonts/geist-latin.woff2",
  weight: "100 900",
  variable: "--artwork-font",
  fallback: ["Arial", "sans-serif"],
  display: "swap",
  preload: false,
});
const footageLabel = "Original footage · Illustrated overlay";
const steps = [
  { label: "Detect", caption: footageLabel },
  { label: "Track", caption: footageLabel },
  { label: "Save", caption: "18 frames → 1 item" },
] as const;

// Frames 56–73 from embers/backend/testtt.mp4, tracked in 180×170 coordinates.
const track = [
  [25, 32, 63, 95], [29, 31, 64, 96], [32, 30, 64, 97],
  [36, 29, 65, 98], [39, 29, 65, 98], [43, 28, 66, 100],
  [48, 28, 66, 100], [52, 28, 67, 101], [57, 27, 67, 103],
  [61, 27, 69, 104], [65, 27, 69, 105], [70, 27, 70, 106],
  [74, 27, 71, 108], [77, 28, 72, 109], [81, 29, 74, 109],
  [85, 29, 75, 111], [90, 30, 76, 112], [94, 31, 77, 113],
] as const;
const timeline = [
  { stage: 0, at: 0 },
  ...track.slice(1).map((_, i) => ({ stage: 1, at: 2000 + i * 100 + (i >= 8 ? 650 : 0) })),
  { stage: 2, at: 5200 },
  { stage: 2, at: 6900 },
];
const strips = Array.from({ length: 5 }, (_, row) => mediaUrl(`/media/embers-${row}.webp`));

// The browser keeps decoded SVG images cached long after they leave the scene.
// Give each temporary strip its own bitmap so its pixels can leave with it.
function BitmapStrip({ row }: { row: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const href = strips[row];

  useEffect(() => {
    const target = canvas.current!;
    const context = target.getContext("bitmaprenderer");
    let disposed = false;
    async function load() {
      if (!context) return setFallback(true);
      const response = await fetch(href);
      if (!response.ok) throw new Error(`Could not load Embers frame strip (${response.status})`);
      const blob = await response.blob();
      if (disposed) return;
      const bitmap = await createImageBitmap(blob);
      if (disposed) return bitmap.close();
      target.width = bitmap.width;
      target.height = bitmap.height;
      context.transferFromImageBitmap(bitmap);
    }
    void load().catch(() => {
      if (!disposed) setFallback(true);
    });
    return () => {
      disposed = true;
      target.width = 0;
    };
  }, [href]);

  if (fallback) return <image href={href} y={row * 170} width="720" height="170" />;
  return <foreignObject y={row * 170} width="720" height="170">
    <canvas ref={canvas} width={0} height={0} style={{ display: "block", width: "100%", height: "100%" }} />
  </foreignObject>;
}

function TrackingStrips({ current, next }: { current: number; next: number }) {
  // Native images use less memory in a single column. Keep the request type
  // consistent with the preloads even if the screen rotates during playback.
  const [native] = useState(() => window.matchMedia("(max-width: 720px)").matches ||
    typeof createImageBitmap !== "function" || typeof ImageBitmapRenderingContext === "undefined");

  useEffect(() => {
    // Detect already mounts strips 0 and 1. Each subsequent strip can last just 400 ms.
    if (next !== 1) return;
    for (const url of strips.slice(2)) {
      if (native) preload(url, { as: "image" });
      else preload(url, { as: "fetch", crossOrigin: "anonymous" });
    }
  }, [native, next]);

  return strips.map((href, row) => {
    if (row === 0 || (row !== current && row !== next)) return null;
    return native ? <image key={href} href={href} y={row * 170} width="720" height="170" />
      : <BitmapStrip key={href} row={row} />;
  });
}

function shot(index: number, x = 0, y = 0, width = 180, height = 170) {
  return `${(index % 4) * 180 + x} ${Math.floor(index / 4) * 170 + y} ${width} ${height}`;
}

// Use the original inventory's totals and first three records at gallery scale.
const Inventory = memo(function Inventory({ source }: { source: string }) {
  return <g className="eflow-inventory-view" fill="#18181b">
    <rect y="5" width="180" height="170" fill="white" />
    <image href={mediaUrl("/media/embers-logo.webp")} x="8" y="28" width="41" height="13.45" />
    <text x="171" y="37" textAnchor="end" fontSize="7">
      <tspan fill="#15803d">26 items</tspan>
      <tspan dx="6" fill="#1d4ed8">$2,941 est.</tspan>
    </text>
    {[
      { name: "Computer monitor", price: 120, crop: shot(0, 48, 15, 62, 86) },
      { name: "Mini fridge", price: 150, crop: shot(2, 70, 22, 110, 126) },
      { name: "Leather armchair", price: 300, crop: shot(3, 36, 20, 141, 137) },
    ].map(({ name, price, crop }, i) => <g key={name} transform={`translate(0 ${61 + i * 30})`}>
      {i === 1 && <rect className="eflow-saved-outline" y="-15" width="180" height="30" fill="#e6f0ff" />}
      <svg x="9" y="-12" width="26" height="24" viewBox={crop} preserveAspectRatio="xMidYMid slice">
        <use href={source} />
      </svg>
      <text x="41" y={i === 1 ? -1 : 2.5} fontSize="7">{name}</text>
      <text x="171" y="2.5" textAnchor="end" fontSize="7" fontWeight="600">${price}</text>
    </g>)}
  </g>;
});

function EmbersFlow({ frame, saved, full, running }: { frame: number; saved: boolean; full: boolean; running: boolean }) {
  const id = "embers";
  const source = `#${id}-walkthrough`;
  // The first strip holds the monitor, first and last frames, and armchair.
  const index = frame === 0 ? 1 : frame === track.length - 1 ? 2 : frame + 3;
  const strip = Math.floor(index / 4);
  const next = running && frame < track.length - 1 ? strip + 1 : 0;

  const [x, top, w, h] = track[frame];
  // Stabilize the crop between the footage credit and playback controls.
  const y = Math.min(33, 141 - h);

  return <svg viewBox="0 24 180 130" role="img" aria-label={saved
    ? "The inventory contains a single mini fridge with an estimated replacement cost of $150."
    : "An illustrated tracking box follows the same mini fridge in the original Embers home video."}>
    <defs>
      <g id={`${id}-walkthrough`}>
        <image href={galleryPreviews.embers} width="720" height="850" />
        {full && <image href={strips[0]} width="720" height="170" />}
      </g>
    </defs>
    <g className="eflow-detection-view" aria-hidden={saved}>
      <svg y={y - top} width="180" height="170" viewBox={shot(index)}>
        <use href={source} />
        {full && <TrackingStrips current={strip} next={next} />}
      </svg>
    </g>
    <Inventory source={source} />
    <g className="eflow-object" data-flow-id="embers-gallery-track" transform={`translate(${x} ${y})`}>
      <g className="eflow-crop">
        {/* The crop only moves away from the underlying photo during Save. */}
        {strip === 0 && <svg width={w} height={h} viewBox={shot(index, x, top, w, h)}>
          <use href={source} />
        </svg>}
        <g className="eflow-captured-image">
          <rect width={w} height={h} fill="none" stroke="#ff681d" strokeWidth="1.3" />
          <text x="4" y="10" fontSize="6.5" fill="white" fontWeight="600">Mini fridge</text>
        </g>
      </g>
      <g className="eflow-id">
        <text x="4" y="17" fill="white" fontSize="6" fontWeight="600">ID 04</text>
      </g>
    </g>
  </svg>;
}

export function ProductFlowArtwork({ kind }: { kind: "embers" }) {
  const root = useRef<HTMLDivElement>(null);
  const full = useFullPreview(root);
  return <ArtworkWindow name="Embers" className={full ? geist.variable : undefined}>
    <div ref={root} className={`product-flow-artwork product-flow-${kind}`}>
      <AnimatedArtwork label="Embers animated workflow" steps={steps} timeline={timeline}>
        {(stage, frame, _pause, _selectStep, { running }) => <>
          <EmbersFlow frame={Math.min(frame, track.length - 1)} saved={stage === 2} full={full} running={running} />
          {stage !== 2 && <span className="eflow-counter">Frame {frame + 1}/{track.length}</span>}
        </>}
      </AnimatedArtwork>
    </div>
  </ArtworkWindow>;
}
