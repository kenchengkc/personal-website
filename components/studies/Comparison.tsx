"use client";

import { ArrowLeft, ArrowRight, CheckCheck, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useId, type ReactNode } from "react";
import { changeStudyHash } from "./StudyControls";
import styles from "./comparison.module.css";

type ComparisonProps = {
  title: string;
  icon: LucideIcon;
  controls: ReactNode;
  children: ReactNode;
  note: string;
  annotation: string;
  verified?: boolean;
};

export function Comparison({ title, icon: Icon, controls, children, note, annotation, verified }: ComparisonProps) {
  return (
    <section className={styles.panel} aria-label="Comparison">
      <div className={styles.header}>
        <h2><Icon size={18} aria-hidden />{title}</h2>
        <div className={styles.controls}>{controls}</div>
      </div>
      <div className={styles.cases}>{children}</div>
      <div className={styles.note}>
        <span>{note}</span>
        <span className={verified ? styles.verified : undefined}>{verified && <CheckCheck size={16} aria-hidden />}{annotation}</span>
      </div>
    </section>
  );
}

function ViewLink({ hash, label, children }: { hash: string; label?: string; children: ReactNode }) {
  const path = usePathname();
  return <a href={hash ? `#${hash}` : path} aria-label={label} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    changeStudyHash(hash, "push");
    // Focus the persistent wrapper now, before a new control can receive focus.
    const view = document.getElementById("study-view");
    view?.focus({ preventScroll: true });
    // Keep the replacement visible even when the second case was below the fold.
    requestAnimationFrame(() => {
      if (view && view.getBoundingClientRect().top < 0) view.scrollIntoView({ behavior: "instant" });
    });
  }}>{children}</a>;
}

type CaseProps = {
  title: string;
  subtitle: string;
  result: ReactNode;
  runHash: string;
  children: ReactNode;
};

export function ComparisonCase({ title, subtitle, result, runHash, children }: CaseProps) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className={styles.case}>
      <h3 id={heading}>{title}</h3>
      <p>{subtitle}</p>
      {children}
      <div className={styles.outcome}>
        <strong>{result}</strong>
        <ViewLink hash={runHash} label={`Inspect run for ${title}`}>Inspect run <ArrowRight size={15} aria-hidden /></ViewLink>
      </div>
    </section>
  );
}

type BarProps = Omit<CaseProps, "children" | "result"> & {
  labels: readonly [string, string];
  values: readonly [number, number];
  format: (value: number) => string;
  maximum?: number;
  winner?: string;
  difference?: string;
};

export function BarComparison({ labels, values, format, maximum = Math.max(...values), winner, difference, ...props }: BarProps) {
  const faster = values[0] < values[1] ? 0 : 1;
  const speedup = Math.max(...values) / Math.min(...values);
  return (
    <ComparisonCase {...props} result={<>
      {winner ?? labels[faster]} · <b className={faster === 0 ? styles.blue : undefined}>{difference ?? `${speedup.toFixed(2)}× faster`}</b>
    </>}>
      <dl className={styles.bars}>
        {labels.map((label, index) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{format(values[index])}</dd>
            <dd aria-hidden="true" className={styles.track}><span style={{ width: `${values[index] / maximum * 100}%` }} /></dd>
          </div>
        ))}
      </dl>
    </ComparisonCase>
  );
}

export function InspectedRun({ backHash, children }: { backHash: string; children: ReactNode }) {
  return <>
    <div className={styles.back}>
      <ViewLink hash={backHash}><ArrowLeft size={16} aria-hidden />Compare both cases</ViewLink>
    </div>
    {children}
  </>;
}
