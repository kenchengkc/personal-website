"use client";

import { Link2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import styles from "./study.module.css";

function subscribeHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function replaceHash(value: string) {
  const url = new URL(window.location.href);
  url.hash = value;
  if (url.href === window.location.href) return;
  // Keep a scrub through the chart to one entry in the browser's history.
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event("hashchange"));
}

export function useStudyHash() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  return [hash, replaceHash] as const;
}

export function CopyStudyLink() {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState("");

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function copy() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setFallback(url);
    }
  }

  return (
    <>
      <button type="button" className={styles.copy} onClick={copy} aria-label="Copy study link" title="Copy study link">
        <span role="status">{copied && "Copied"}</span>
        <Link2 size={18} aria-hidden />
      </button>
      {fallback && (
        <input
          className={styles.link}
          aria-label="Select and copy this link"
          autoFocus
          readOnly
          value={fallback}
          onFocus={event => event.currentTarget.select()}
          onBlur={() => setFallback("")}
        />
      )}
    </>
  );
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
