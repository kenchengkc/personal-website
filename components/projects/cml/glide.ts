import { useEffect, useRef, useState } from "react";

const easeInOut = (t: number) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

/** Follows a numeric target. While motion is allowed, changes glide from the value on screen. */
export function useGlide(target: number, animate: boolean, duration = 700) {
  const [value, setValue] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const from = shown.current;
    let frame = 0;
    if (!animate || from === target) {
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
  }, [target, animate, duration]);

  return animate ? value : target;
}
