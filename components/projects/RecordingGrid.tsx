"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { artworkModalChange } from "./playback-preferences";

const bufferThreshold = .001;
const playThreshold = .25;
const switchMargin = .05;
const thresholds = [bufferThreshold, ...Array.from({ length: 100 }, (_, i) => (i + 1) / 100)];

type Selection = { kind: string | undefined; canPlay: boolean };
const Playback = createContext<(Selection & { requestPlay: (player: HTMLVideoElement) => void }) | null>(null);

export function useRecordingPlayback(kind: string) {
  const playback = useContext(Playback)!;
  const mode = playback.kind !== kind ? "idle" : playback.canPlay ? "play" : "buffer";
  return { mode, requestPlay: playback.requestPlay };
}

export function RecordingGrid({ children }: { children: ReactNode }) {
  const grid = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLVideoElement | null>(null);
  const ratios = useRef(new Map<Element, number>());
  const requested = useRef<HTMLVideoElement | null>(null);
  const [selection, setSelection] = useState<Selection>({ kind: undefined, canPlay: false });

  function select(player: HTMLVideoElement | null, canPlay: boolean) {
    if (active.current !== player) active.current?.pause();
    active.current = player;
    const kind = player?.closest<HTMLElement>("[data-preview]")?.dataset.preview;
    setSelection(previous => previous.kind === kind && previous.canPlay === canPlay ? previous : { kind, canPlay });
  }

  function requestPlay(player: HTMLVideoElement) {
    // The footer can still be clickable when the sticky tabs cover the picture.
    if ((ratios.current.get(player) ?? 0) < playThreshold && !player.closest("dialog:modal")) {
      player.scrollIntoView({ block: "center", behavior: "instant" });
    }
    requested.current = player;
    select(player, true);
  }

  useEffect(() => {
    const container = grid.current!;
    const tabs = container.closest(".portfolio-gallery")!.querySelector<HTMLElement>(".portfolio-navigation")!;
    const players = Array.from(container.querySelectorAll<HTMLVideoElement>(".product-browser-screen video"));
    const visibility = ratios.current;
    const ratio = (player: HTMLVideoElement | null) => player ? visibility.get(player) ?? 0 : 0;
    // On a tall tablet a fraction of the first recording can be visible at
    // the top of the page. Leave its poster in place until the visitor scrolls
    // or interacts. Deep links, restored positions and explicit play still work.
    let visited = window.scrollY > 0;
    function startAutoplay() {
      visited = true;
      choose();
    }

    function choose() {
      const modal = container.querySelector("dialog:modal");
      if (document.hidden || modal) {
        requested.current = null;
        const expanded = document.hidden ? null : modal?.querySelector("video") ?? null;
        select(expanded, !!expanded);
        return;
      }
      if (!visited && !requested.current) return;

      // Honor a click while that recording is in view. A small lead is required
      // to change autoplay near a tie, so tiny scroll reversals don't restart it.
      if (requested.current?.paused || ratio(requested.current) < playThreshold) requested.current = null;
      let winner: HTMLVideoElement | null = null;
      for (const player of players) {
        if (ratio(player) > ratio(winner)) winner = player;
      }
      const current = active.current;
      if (ratio(current) >= playThreshold && ratio(winner) - ratio(current) < switchMargin) winner = current;
      if (requested.current) winner = requested.current;
      select(winner, ratio(winner) >= playThreshold);
    }

    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      // The sticky category bar obscures the top of the inline recordings.
      observer = new IntersectionObserver(entries => {
        // Crossing the lowest threshold can be the final notification on exit.
        for (const { target, intersectionRatio } of entries) {
          visibility.set(target, intersectionRatio >= bufferThreshold ? intersectionRatio : 0);
        }
        choose();
      }, { threshold: thresholds, rootMargin: `-${tabs.offsetHeight}px 0px 0px` });
      players.forEach(player => observer.observe(player));
    }

    const resize = new ResizeObserver(observe);
    resize.observe(tabs);
    if (!visited) window.addEventListener("scroll", startAutoplay, { passive: true, once: true });
    document.addEventListener(artworkModalChange, choose);
    document.addEventListener("visibilitychange", choose);
    return () => {
      window.removeEventListener("scroll", startAutoplay);
      document.removeEventListener("visibilitychange", choose);
      visibility.clear();
      document.removeEventListener(artworkModalChange, choose);
      resize.disconnect();
      observer?.disconnect();
    };
  }, []);

  return <Playback.Provider value={{ ...selection, requestPlay }}>
    <div className="portfolio-grid" ref={grid}>{children}</div>
  </Playback.Provider>;
}
