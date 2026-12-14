"use client";

import { useSyncExternalStore, type PointerEvent } from "react";
import { quantivValidation } from "@/data/quantiv-validation";
import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import styles from "./quantiv-experiment.module.css";

const compactQuery = "(max-width: 580px)";
const count = new Intl.NumberFormat("en-US");
const left = 40;
const right = 670;
const step = (right - left) / 24;

function subscribeWidth(notify: () => void) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function x(days: number) {
  return left + (25 - days) * step;
}

export function QuantivExperiment() {
  const [hash, setHash] = useStudyHash();
  const match = /^(options|history)\/([1-9]|1\d|2[0-5])$/.exec(hash);
  const cohort = match?.[1] === "history" ? "history" : "options";
  const days = match ? Number(match[2]) : 5;
  const { benchmark, rows } = quantivValidation[cohort];
  const selected = rows[days - 1];
  const horizon = `${days} ${days === 1 ? "day" : "days"}`;

  const compact = useSyncExternalStore(subscribeWidth, () => window.matchMedia(compactQuery).matches, () => false);
  const bottom = compact ? 369 : 221;
  const y = (error: number) => bottom - (error - 3) * (compact ? 63 : 37);

  function choose(day: number, group = cohort) {
    if (day === days && group === cohort) return;
    setHash(group === "options" && day === 5 ? "" : `${group}/${day}`);
  }

  function scrub(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || (event.pointerType !== "mouse" && !event.buttons)) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    choose(Math.max(1, Math.min(25, 25 - Math.round((point.x - left) / step))));
  }

  return <>
    <section className={styles.panel} aria-label="Forecast error">
      <div className={styles.header}>
        <span>Forecast error</span>
        <StudyToggle label="Stocks" options={["With options", "Without options"]}
          selected={cohort === "options" ? 0 : 1} onChange={index => choose(days, index === 0 ? "options" : "history")} />
      </div>
      <div className={styles.plot}>
        <div className={styles.legend}>
          <span>Quantiv</span><span>{benchmark}</span><small>Lower is better</small>
        </div>
        <div className={styles.axis}>Mean absolute error in percentage points</div>
        <svg viewBox={compact ? "0 0 700 418" : "0 0 700 247"} role="img"
          aria-label={`Forecast error ${horizon} before earnings in percentage points. Quantiv ${selected.model.toFixed(2)}, ${benchmark} ${selected.baseline.toFixed(2)}.`}
          onPointerDown={scrub} onPointerMove={scrub}>
          {[3, 4, 5, 6, 7, 8].map(value => <g key={value}>
            <path stroke="#33404d" d={`M${left} ${y(value)}H${right}`} />
            <text x="25" y={y(value) + 5} textAnchor="end">{value}</text>
          </g>)}
          {[25, 20, 15, 10, 5, 1].map(day =>
            <text key={day} x={x(day)} y={compact ? 412 : 243} textAnchor="middle">{day}</text>
          )}
          <path stroke="#a5b9c7" strokeDasharray="4 4" d={`M${x(days)} 21V${bottom}`} />
          {(["baseline", "model"] as const).map(key => <g key={key} className={styles[key]}>
            <polyline fill="none" stroke="currentColor" strokeWidth={compact ? 4 : 2.7}
              points={rows.map(row => `${x(row.days)},${y(row[key])}`).join(" ")} />
            {rows.map(row => <circle key={row.days} cx={x(row.days)} cy={y(row[key])}
              r={compact ? 4 : 2.65} fill="currentColor" />)}
            <circle cx={x(days)} cy={y(selected[key])} r={compact ? 10 : 6}
              stroke="#101e28" strokeWidth="2" fill="currentColor" />
          </g>)}
        </svg>
        <div className={styles.axis}>Days before earnings</div>
        <input type="range" aria-label="Forecast horizon" aria-valuetext={`${horizon} before earnings`}
          min="1" max="25" dir="rtl" value={days} onChange={event => choose(event.target.valueAsNumber)} />
      </div>
      <div className={styles.results} role="status" aria-label="Forecast comparison">
        <div><strong>{horizon} out</strong>{count.format(selected.matched)} observations</div>
        <div><strong className={styles.model}>{selected.model.toFixed(2)} pp</strong>Quantiv</div>
        <div><strong className={styles.baseline}>{selected.baseline.toFixed(2)} pp</strong>{benchmark}</div>
        <div><strong>{selected.improvement.toFixed(1)}%</strong>Lower error</div>
      </div>
    </section>
    <StudyFinding title="One earnings event can appear at several horizons.">
      I compared the model and its benchmark on the same held-out observations at each lead time.
      The chart measures forecast error in percentage points (pp). It does not measure trading returns.
    </StudyFinding>
    <div className={styles.date}>December 13, 2026 validation report · 25 horizons · Two cohorts</div>
  </>;
}
