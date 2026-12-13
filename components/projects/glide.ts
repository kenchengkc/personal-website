import { useEffect, useRef, useState } from "react";
import type { ArtworkMotion } from "./AnimatedArtwork";

export function glideMode(motion: ArtworkMotion) {
  return motion.settled ? "instant" : motion.running ? "animate" : "pause";
}

const easeInOut = (t: number) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** Follows a numeric target. While motion is allowed, changes glide from the value on screen. */
export function useGlide(target: number, mode: "instant" | "animate" | "pause", duration: number) {
  const [value, setValue] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    if (mode === "pause") return;
    const from = shown.current;
    let frame = 0;
    if (mode === "instant" || from === target) {
      shown.current = target;
      frame = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(frame);
    }
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      shown.current = from + (target - from) * easeInOut(progress);
      setValue(shown.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, mode, duration]);

  return mode === "instant" ? target : value;
}
