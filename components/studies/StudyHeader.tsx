"use client";

import { ArrowUpRight, Link2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { site } from "@/lib/site";
import { useStudyHash } from "./StudyControls";
import { asterRuns, mlflowRuns } from "./study-runs";
import { comparisonHash, parseQuantivHash } from "./quantiv-hash";
import styles from "./study.module.css";

type Slug = "revision-index" | "mlflow" | "aster" | "quantiv";

function shareOptions(slug: Slug, hash: string) {
  if (slug === "revision-index") return { overview: hash, runs: [] };
  if (slug === "mlflow") return mlflowRuns(hash);
  if (slug === "aster") return asterRuns(hash);
  const { days } = parseQuantivHash(hash);
  return {
    overview: comparisonHash(days),
    runs: [
      { title: "With options", hash: `options/${days}` },
      { title: "Without options", hash: `history/${days}` },
    ],
  };
}

export function StudyHeader({ slug, children }: { slug: Slug; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <header>
      <div className={styles.header}>
        {children}
        <div className={styles.actions}>
          <a href={site.resumePath} target="_blank" rel="noopener noreferrer">
            Resume <ArrowUpRight size={16} aria-hidden />
          </a>
          <button type="button" className={styles.share} aria-expanded={open} aria-controls="share-study"
            onClick={() => setOpen(!open)}>
            <Link2 size={16} aria-hidden />Share
          </button>
        </div>
      </div>
      {open && <SharePanel slug={slug} />}
    </header>
  );
}

function SharePanel({ slug }: { slug: Slug }) {
  const [hash] = useStudyHash();
  const { overview, runs } = shareOptions(slug, hash);
  const inspecting = runs.some(run => run.hash === hash);
  const [selected, setSelected] = useState(-1);
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const url = new URL(window.location.href);
  url.hash = inspecting ? hash : runs[selected]?.hash ?? overview;

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(""), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(url.href);
    } catch {
      field.current?.focus();
      field.current?.select();
    }
  }

  return (
    <div id="share-study" className={styles.sharing}>
      <strong>Link to study</strong>
      {runs.length > 0 && !inspecting && <select aria-label="Shared view" value={selected} onChange={event => setSelected(Number(event.target.value))}>
        <option value={-1}>Both cases</option>
        {runs.map((run, i) => <option key={run.title} value={i}>{run.title}</option>)}
      </select>}
      <input ref={field} aria-label="Select and copy this link" readOnly value={url.href} onFocus={event => event.target.select()} />
      <button type="button" onClick={copy} aria-live="polite">{copied === url.href ? "Copied" : "Copy link"}</button>
    </div>
  );
}
