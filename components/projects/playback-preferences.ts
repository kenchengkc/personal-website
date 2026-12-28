import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";
export const artworkModalChange = "artworkmodalchange";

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

export function useArtworkInView(root: RefObject<HTMLElement | null>, threshold: number) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const scene = root.current;
    if (!scene) return;
    let intersects = false;
    // A native modal covers the other cards without changing their intersection.
    function update() {
      const modal = document.querySelector(".artwork-window-dialog:modal");
      setInView(intersects && (!modal || modal.contains(scene)));
    }
    const observer = new IntersectionObserver(entries => {
      // A quick scroll can queue several changes for the same artwork.
      const latest = entries.at(-1)!;
      intersects = latest.isIntersecting && latest.intersectionRatio >= threshold;
      update();
    }, { threshold });
    observer.observe(scene);
    document.addEventListener(artworkModalChange, update);
    return () => {
      observer.disconnect();
      document.removeEventListener(artworkModalChange, update);
    };
  }, [root, threshold]);
  return inView;
}

// Upgrade the lightweight first frame about one card before it enters view.
// Once loaded, keep the full artwork across category switches.
export function useFullPreview(root: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      // A collapsed gallery panel can touch the viewport with zero visible area.
      if (!entries.at(-1)?.intersectionRatio) return;
      setFull(true);
      observer.disconnect();
    }, { rootMargin: "320px 0px", threshold: .001 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, [root]);
  return full;
}
