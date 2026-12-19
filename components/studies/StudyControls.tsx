"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import styles from "./study.module.css";

function subscribeHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function changeStudyHash(value: string, mode: "push" | "replace" = "replace") {
  const url = new URL(window.location.href);
  url.hash = value;
  if (url.href === window.location.href) return;
  // Inspecting a run is navigation. Scrubbing or changing measures stays in one entry.
  if (mode === "push") window.history.pushState(window.history.state, "", url);
  else window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event("hashchange"));
}

export function useStudyHash() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  return [hash, changeStudyHash] as const;
}

type ToggleProps = {
  label: string;
  options: readonly string[];
  selected: number;
  onChange: (index: number) => void;
};

export function StudyToggle({ label, options, selected, onChange }: ToggleProps) {
  return (
    <div className={styles.toggle} role="group" aria-label={label}>
      {options.map((option, index) => (
        <button type="button" key={option} aria-pressed={index === selected} onClick={() => onChange(index)}>
          {option}
        </button>
      ))}
    </div>
  );
}

export function StudyFinding({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.finding}>
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  );
}
