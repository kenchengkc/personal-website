import type { CSSProperties } from "react";
import { mlflowBenchmark } from "@/data/mlflow-benchmark";
import styles from "./mlflow-scan.module.css";

// The saved plan records operation totals. This split gives the first probe
// enough screen time to read before illustrating the fallback.
export const probeFraction = 0.32;

const headers = Array.from({ length: 8 }, (_, i) => i);
const pages = Array.from({ length: 7 }, (_, i) => i);
const bulkTables = ["Traces", "Spans", "Tags"];
const lookupTables = ["Spans", "Tags"];

function HeaderQueue({ progress, probe }: { progress: number; probe: boolean }) {
  const cursor = progress * (headers.length - 1);
  const current = Math.floor(cursor);
  return <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className={styles.queue}>
    {headers.map(i => {
      const x = 2 + 12 * i;
      const rejected = probe && (i < current || progress === 1);
      return <g key={i} className={i === current && !rejected ? styles.current : i <= current ? styles.seen : styles.pending}>
        <path d={`M${x} 8h6l4 4v12H${x}z`} />
        {rejected ? <path className={styles.mark} d={`M${x + 2.5} 15l5 5m0-5l-5 5`} />
          : <path className={styles.mark} d={`M${x + 2} 16h6m-6 3h4`} />}
      </g>;
    })}
    <path className={styles.rail} d="M2 28h95" />
    <path className={styles.cursor} transform={`translate(${7 + 12 * cursor} 0)`} d="M-3 1h6L0 6z" />
  </svg>;
}

export function MlflowScan({ faster, progress }: { faster: boolean; progress: number }) {
  const probeDone = faster && progress >= probeFraction;
  const sweep = Math.max(0, (progress - probeFraction) / (1 - probeFraction));
  // A moving dot follows each illustrated lookup out to a table and back.
  const lookupStep = progress * headers.length * 2;
  const lookup = Math.min(headers.length * 2 - 1, Math.floor(lookupStep));
  const travel = 1 - Math.abs((lookupStep % 1) * 2 - 1);
  const lookupPage = (lookup * 3) % pages.length;
  const activeTable = lookup % 5 === 4 || progress === 1 ? "Tags" : "Spans";
  const tables = faster ? bulkTables : lookupTables;
  const { probeHeaders, probeMatches } = mlflowBenchmark.fasterScan;
  const headerLabel = faster
    ? probeDone ? `${probeMatches} of ${probeHeaders} pass` : `First ${probeHeaders} headers`
    : "Oldest headers";
  return <div className={styles.scan} role="img"
    aria-label={faster
      ? "The first 200 matching headers yield no eligible traces. The search then scans trace records, spans and tags in bulk."
      : "The original search walks trace headers from oldest to newest and makes individual lookups for spans and archive tags."}>
    <div className={styles.node} aria-hidden="true">
      <span className={styles.label}>{headerLabel}</span>
      <HeaderQueue progress={faster ? Math.min(1, progress / probeFraction) : progress} probe={faster} />
    </div>
    <svg className={styles.arrow} viewBox="0 0 14 10" aria-hidden="true">
      <path d="M1 5h11m-4-4 4 4-4 4" />
      {!faster && progress < 1 && <circle className={styles.packet} cx={2 + 10 * travel} cy="5" r="2.4" />}
    </svg>
    <div className={styles.node} aria-hidden="true">
      <span className={styles.label}>{faster ? "Scan tables in bulk" : "Per-trace checks"}</span>
      <div className={styles.tables} style={{ "--sweep": `${sweep * 100}%` } as CSSProperties}>
        {tables.map(table => (
          <div className={styles.table} key={table}>
            <span>{table}</span>
            <div className={styles.pages}>
              {pages.map(page => (
                <i key={page} data-read={(probeDone && page + 1 <= sweep * pages.length) || undefined}
                  className={!faster && table === activeTable && page === lookupPage ? styles.hit : undefined} />
              ))}
              {probeDone && progress < 1 && <b className={styles.sweep} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>;
}
