import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeMotion(notify: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener("change", notify);
  return () => preference.removeEventListener("change", notify);
}

function subscribeVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

export function useReducedMotion(serverValue = true) {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => serverValue);
}

export function usePageVisible() {
  // Scenes still wait for their viewport observer. Match a foreground load
  // so hydration doesn't immediately rerender every offscreen scene.
  return useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
}

// Upgrade the lightweight first frame about one card before it enters view.
// Once loaded, keep the full artwork across category switches.
export function useFullPreview(root: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      // A collapsed gallery panel can touch the viewport with zero visible area.
      if (!entry.intersectionRatio) return;
      setFull(true);
      observer.disconnect();
    }, { rootMargin: "320px 0px", threshold: .001 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, [root]);
  return full;
}
