import { useEffect, useRef, useState } from "react";
import type { ArtworkMotion } from "./AnimatedArtwork";

export function glideMode(motion: ArtworkMotion) {
  return motion.settled ? "instant" : motion.running ? "animate" : "pause";
}

const easeInOut = (t: number) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** Follows a numeric target. While motion is allowed, changes glide from the value on screen. */
export function useGlide(target: number, mode: "instant" | "animate" | "pause", duration: number) {
  const [value, setValue] = useState(target);
  const glide = useRef({ from: target, to: target, shown: target, elapsed: 0 });

  useEffect(() => {
    if (mode === "pause") return;
    const state = glide.current;
    let frame = 0;
    if (mode === "instant" || state.shown === target) {
      glide.current = { from: target, to: target, shown: target, elapsed: 0 };
      frame = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(frame);
    }
    // Returning to a tab resumes the same curve. Only a new destination
    // should start another full transition.
    if (state.to !== target) {
      state.from = state.shown;
      state.to = target;
      state.elapsed = 0;
    }
    const start = performance.now() - state.elapsed;
    const step = (now: number) => {
      state.elapsed = Math.max(0, now - start);
      const progress = Math.min(1, state.elapsed / duration);
      state.shown = progress === 1 ? target : state.from + (target - state.from) * easeInOut(progress);
      setValue(state.shown);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, mode, duration]);

  return mode === "instant" ? target : value;
}
