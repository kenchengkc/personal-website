"use client";

import { useSyncExternalStore, type PointerEvent } from "react";
import { ChartNoAxesCombined, ChevronLeft, ChevronRight } from "lucide-react";
import { quantivValidation } from "@/data/quantiv-validation";
import { Comparison, ComparisonCase, InspectedRun } from "./Comparison";
import { comparisonHash, horizons, parseQuantivHash, type Cohort } from "./quantiv-hash";
import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import styles from "./quantiv-experiment.module.css";

const compactQuery = "(max-width: 580px)";
const count = new Intl.NumberFormat("en-US");
const cohorts = ["options", "history"] as const;
const titles = { options: "With options", history: "Without options" };

function horizonLabel(days: number) {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

function subscribeWidth(notify: () => void) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

type ForecastProps = { cohort: Cohort; days: number; choose: (day: number, group?: Cohort) => void };

function ForecastPlot({ cohort, days, choose, variant }: ForecastProps & {
  variant: "overview" | "compact" | "wide";
}) {
  const compact = variant === "compact";
  const overview = variant === "overview";
  const { benchmark, rows } = quantivValidation[cohort];
  const selected = rows[days - 1];
  const left = 40;
  const right = 670;
  const step = (right - left) / (horizons - 1);
  const bottom = compact ? 369 : 221;
  const height = compact ? 418 : 247;
  // The overview follows the day stepper. The detailed replay counts down to earnings.
  const x = (day: number) => left + (overview ? day - 1 : horizons - day) * step;
  const y = (error: number) => bottom - (error - 3) * (compact ? 63 : 37);

  function scrub(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || (!event.buttons && (overview || event.pointerType !== "mouse"))) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const offset = Math.round((point.x - left) / step);
    const day = Math.max(1, Math.min(horizons, overview ? 1 + offset : horizons - offset));
    if (day !== days) choose(day);
  }

  return (
    <svg viewBox={`0 0 700 ${height}`} role="img"
      aria-label={`Forecast error ${horizonLabel(days)} before earnings in percentage points. Quantiv ${selected.model.toFixed(2)}, ${benchmark} ${selected.baseline.toFixed(2)}.`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        scrub(event);
      }}
      onPointerMove={scrub}>
      {[3, 4, 5, 6, 7, 8].map(value => <g key={value}>
        <path stroke="var(--grid)" d={`M${left} ${y(value)}H${right}`} />
        <text x="25" y={y(value)} dominantBaseline="middle" textAnchor="end">{value}</text>
      </g>)}
      {[1, 5, 10, 15, 20, 25].map(day =>
        <text key={day} x={x(day)} y={height - 4} textAnchor="middle">{day}</text>
      )}
      <path stroke="var(--guide)" strokeDasharray={overview ? undefined : "4 4"} d={`M${x(days)} 21V${bottom}`} />
      {(["baseline", "model"] as const).map(key => <g key={key} className={styles[key]}>
        <polyline fill="none" stroke="currentColor" strokeWidth={compact || overview ? 4 : 2.7}
          points={rows.map(row => `${x(row.days)},${y(row[key])}`).join(" ")} />
        {!overview && rows.map(row => <circle key={row.days} cx={x(row.days)} cy={y(row[key])}
          r={compact ? 4 : 2.65} fill="currentColor" />)}
        <circle cx={x(days)} cy={y(selected[key])} r={compact ? 10 : overview ? 8 : 6}
          stroke="var(--point-edge)" strokeWidth="2" fill="currentColor" />
      </g>)}
    </svg>
  );
}

function ForecastComparison({ days, choose }: Pick<ForecastProps, "days" | "choose">) {
  const horizon = horizonLabel(days);
  const controls = <div className={styles.stepper}>
    <button type="button" aria-label="One day closer" disabled={days === 1} onClick={() => choose(days - 1)}>
      <ChevronLeft size={16} aria-hidden />
    </button>
    <input type="range" aria-label="Days before earnings" aria-valuetext={`${horizon} before earnings`}
      min="1" max={horizons} value={days} onChange={event => choose(event.target.valueAsNumber)} />
    <span>{horizon}</span>
    <button type="button" aria-label="One day earlier" disabled={days === horizons} onClick={() => choose(days + 1)}>
      <ChevronRight size={16} aria-hidden />
    </button>
  </div>;

  return <>
    <Comparison title="Days before earnings" icon={ChartNoAxesCombined} controls={controls}
      note="Mean absolute error in percentage points (pp). Lower is better." annotation="Days before earnings →">
      {cohorts.map(cohort => {
        const { benchmark, rows } = quantivValidation[cohort];
        const selected = rows[days - 1];
        return (
          <ComparisonCase key={cohort} title={titles[cohort]} subtitle={`${count.format(selected.matched)} matched observations`}
            result={<b>{selected.improvement.toFixed(1)}% lower error</b>} runHash={`${cohort}/${days}`}>
            <div className={styles.overview}>
              <ForecastPlot cohort={cohort} days={days} choose={choose} variant="overview" />
              <dl>
                <div className={styles.baseline}><dt>{benchmark}</dt><dd>{selected.baseline.toFixed(2)} pp</dd></div>
                <div className={styles.model}><dt>Quantiv</dt><dd>{selected.model.toFixed(2)} pp</dd></div>
              </dl>
            </div>
          </ComparisonCase>
        );
      })}
    </Comparison>
    <StudyFinding title="Why two benchmarks?">
      These charts compare Quantiv with uncalibrated forecasts. Where options quotes qualified, I used the
      move implied by their prices. Otherwise I used the median absolute move over up to four prior reports.
    </StudyFinding>
  </>;
}

function ForecastRun({ cohort, days, choose }: ForecastProps) {
  const { benchmark, rows } = quantivValidation[cohort];
  const selected = rows[days - 1];
  const horizon = horizonLabel(days);
  const compact = useSyncExternalStore(subscribeWidth, () => window.matchMedia(compactQuery).matches, () => false);
  const first = Math.max(0, Math.min(days - 3, rows.length - 5));

  return <InspectedRun backHash={comparisonHash(days)}>
    <section className={styles.panel} aria-label="Forecast error">
      <div className={styles.header}>
        <span>Forecast error</span>
        <StudyToggle label="Stocks" options={cohorts.map(group => titles[group])}
          selected={cohorts.indexOf(cohort)} onChange={index => choose(days, cohorts[index])} />
      </div>
      <div className={styles.plot}>
        <div className={styles.legend}>
          <span>Quantiv</span><span>{benchmark}</span><small>Lower is better</small>
        </div>
        <div className={styles.axis}>Mean absolute error in percentage points</div>
        <ForecastPlot cohort={cohort} days={days} choose={choose} variant={compact ? "compact" : "wide"} />
        <div className={styles.axis}>Days before earnings</div>
        <input type="range" aria-label="Forecast horizon" aria-valuetext={`${horizon} before earnings`}
          min="1" max={horizons} dir="rtl" value={days} onChange={event => choose(event.target.valueAsNumber)} />
      </div>
      <div className={styles.results} role="status" aria-label="Forecast comparison">
        <div><strong>{horizon} out</strong>{count.format(selected.matched)} observations</div>
        <div><strong className={styles.model}>{selected.model.toFixed(2)} pp</strong>Quantiv</div>
        <div><strong className={styles.baseline}>{selected.baseline.toFixed(2)} pp</strong>{benchmark}</div>
        <div><strong>{selected.improvement.toFixed(1)}%</strong>Lower error</div>
      </div>
    </section>
    <table className={styles.observations}>
      <caption>Mean absolute error by lead time (pp)</caption>
      <thead><tr><th>Days</th><th>{benchmark}</th><th>Quantiv</th><th>Sample</th></tr></thead>
      <tbody>
        {rows.slice(first, first + 5).map(row => (
          <tr key={row.days} aria-current={row.days === days}>
            <th scope="row">{row.days}</th>
            <td>{row.baseline.toFixed(2)}</td>
            <td>{row.model.toFixed(2)}</td>
            <td>{count.format(row.matched)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <StudyFinding title="One earnings event can appear at several horizons.">
      I compared the model and its benchmark on the same held-out observations at each lead time.
      The chart measures forecast error in percentage points (pp). It does not measure trading returns.
    </StudyFinding>
    <div className={styles.date}>Validation report for 25 horizons and two cohorts, December 13, 2026</div>
  </InspectedRun>;
}

export function QuantivExperiment() {
  const [hash, setHash] = useStudyHash();
  const { cohort, days } = parseQuantivHash(hash);
  if (!cohort) return <ForecastComparison days={days} choose={day => setHash(comparisonHash(day))} />;
  return <ForecastRun cohort={cohort} days={days} choose={(day, group = cohort) => setHash(`${group}/${day}`)} />;
}
