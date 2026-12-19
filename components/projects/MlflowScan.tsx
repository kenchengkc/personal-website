import { memo } from "react";
import { mlflowBenchmark } from "@/data/mlflow-benchmark";
import styles from "./mlflow-scan.module.css";

// The saved plan reports totals, not per-row timestamps. The probe and the
// rows below are schematic, while the two timers use the benchmark medians.
export const probeFraction = 0.32;
const { probeMatches, probeHeaders } = mlflowBenchmark.fasterScan;
const tables = ["traces", "spans", "tags"];
const rows = [0, 1, 2, 3];
const lookupCount = 16;

const RecordGlyph = memo(function RecordGlyph({ column, row }: { column: number; row: number }) {
  const offset = (row * 5 + column * 3) % 13;
  return <svg viewBox="0 0 70 12" aria-hidden="true">
    {column === 0 ? <g>
      <path d="M3 1h5l3 3v7H3zM8 1v3h3" fill="none" stroke="currentColor" />
      <rect x="16" y="4" width={19 + offset} height="3.5" rx="1" />
      <path d="M50 6h15" stroke="currentColor" strokeDasharray="3 2" strokeWidth="3.5" />
    </g> : column === 1 ? <>
      <path d="M5 3h53M13 7h20" stroke="currentColor" strokeWidth="2.5" />
      <rect x={36 + offset} y="6" width={24 - offset} height="2.5" rx="1" />
    </> : <>
      <path d="M3 2h6l4 4-4 4H3z" fill="none" stroke="currentColor" />
      <circle cx="6" cy="6" r="1.1" />
      <rect x="17" y="4" width={26 - offset} height="3.5" rx="1" />
      <rect x="48" y="4" width={9 + offset} height="3.5" rx="1" />
    </>}
  </svg>;
});

// The signal moves every frame. The table changes only when it reaches a row.
const Records = memo(function Records({ column, first, count }: { column: number; first: number; count: number }) {
  return rows.map(row => (
    <div key={row} className={styles.row} data-read={row >= first && row < first + count}>
      <RecordGlyph column={column} row={row} />
    </div>
  ));
});

// Each link spans one gap in the grid. Its endpoints sit on row centers.
const Lookup = memo(function Lookup({ from, to, travel }: { from: number; to: number; travel: number }) {
  const start = (from + 0.5) * 100 / rows.length;
  const end = (to + 0.5) * 100 / rows.length;
  const path = `M0 ${start} C50 ${start}, 50 ${end}, 100 ${end}`;
  return <>
    <path className={styles.link} d={path} />
    <path className={styles.signal} d={path} pathLength="1" strokeDasharray={`${travel} 1`} />
  </>;
});

const fraction = (value: number) => Math.min(1, Math.max(0, value));

export const MlflowScan = memo(function MlflowScan({ phase, progress, showProbeLabel = true }: {
  phase: "individual" | "probe" | "bulk"; progress: number; showProbeLabel?: boolean;
}) {
  const probing = phase === "probe";
  const bulk = phase === "bulk";
  const faster = phase !== "individual";
  const sweep = (progress - probeFraction) / (1 - probeFraction);
  const step = probing ? progress / probeFraction * rows.length : progress * lookupCount;
  const lookup = Math.min(lookupCount - 1, Math.floor(step));
  const sweepIndex = Math.floor(lookup / rows.length);
  const active = [lookup % rows.length, (lookup * 3 + sweepIndex + 2) % rows.length, (lookup + 2) % rows.length];
  // A tag lookup is needed only for some traces. Leave time for both ends
  // to light up together before tracing the lookup back to its header.
  const lastColumn = bulk || active[0] === rows.length - 1 ? 2 : 1;
  const roundTrip = 1 - Math.abs(step % 1 * 2 - 1);
  const travel = probing || progress === 1 ? lastColumn : lastColumn * Math.min(1, roundTrip * 1.4);
  const probeLabel = probing ? `probe ${probeHeaders}` : `${probeMatches} of ${probeHeaders} pass`;

  return <div className={styles.scan} role="img"
    aria-label={faster
      ? "Checking spans and tags for the first 200 matching headers yields no eligible traces. The search then scans all three tables in bulk."
      : "The original search walks trace headers from oldest to newest and checks spans and archive tags individually."}>
    {tables.map((table, column) => (
      <div className={styles.table} key={table}>
        <span>{showProbeLabel && faster && column === 0 && progress < 1 ? probeLabel : table}</span>
        <div className={styles.records}>
          <Records column={column} first={bulk ? 0 : active[column]}
            count={bulk ? Math.ceil(sweep * rows.length) : Number(travel >= column)} />
          {bulk && progress < 1 &&
            <i className={styles.beam} style={{ top: `${sweep * 100}%` }} />}
          {column < lastColumn && <svg className={styles.links} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {bulk ? rows.map(row => <Lookup key={row} from={row} to={row} travel={fraction(sweep * rows.length - row)} />)
              : <Lookup from={active[column]} to={active[column + 1]} travel={fraction(travel - column)} />}
          </svg>}
        </div>
      </div>
    ))}
  </div>;
});
