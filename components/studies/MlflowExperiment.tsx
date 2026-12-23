"use client";

import { memo, useEffect, useState } from "react";
import { Check, Database, Pause, Play, RotateCcw } from "lucide-react";
import { freshMlflowBenchmark, mlflowBenchmark } from "@/data/mlflow-benchmark";
import { MlflowScan, probeFraction } from "../projects/MlflowScan";
import { usePageVisible, useReducedMotion } from "../projects/playback-preferences";
import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import { BarComparison, Comparison, InspectedRun } from "./Comparison";
import { mlflowRuns } from "./study-runs";
import styles from "./mlflow-experiment.module.css";

const playbackMs = 5400;
const milliseconds = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = new Intl.NumberFormat("en-US");
const queues = [freshMlflowBenchmark, {
  ...mlflowBenchmark,
  probeMs: mlflowBenchmark.fasterMs,
  probeScan: mlflowBenchmark.fasterScan,
}];

const Output = memo(function Output({ ids, complete, selected }: {
  ids: string[]; complete: boolean; selected: number;
}) {
  return <div className={styles.output}>
    <span>{complete ? `${ids.length} IDs` : "Output"}</span>
    <div className={styles.cells}>
      {ids.map((id, index) => (
        <i key={id} data-trace-id={complete ? id : undefined}
          className={complete && index === selected ? styles.selected : undefined}
          style={complete && index !== selected ? { opacity: .5 + parseInt(id.slice(-1), 16) / 30 } : undefined} />
      ))}
    </div>
  </div>;
});

function Benchmark({ fresh }: { fresh: boolean }) {
  const { originalScan, originalMs, traceIds, probeMs, probeScan: probe } = queues[fresh ? 0 : 1];
  const maxMs = Math.max(originalMs, probeMs);
  const [selected, setSelected] = useState(0);
  const [position, setPosition] = useState(0);
  const [mode, setMode] = useState<"auto" | "play" | "pause">("auto");
  const reducedMotion = useReducedMotion();
  const visible = usePageVisible();
  const progress = mode === "auto" && reducedMotion ? 1 : position;
  const finished = progress === 1;
  const playing = mode !== "pause" && !finished;

  useEffect(() => {
    if (!visible || !playing) return;
    let last = performance.now();
    function tick(now: number) {
      const elapsed = Math.max(0, Math.min(55, now - last));
      last = now;
      setPosition(previous => Math.min(1, previous + elapsed / playbackMs));
      frame = requestAnimationFrame(tick);
    }
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, visible]);

  function seek(value: number) {
    setPosition(value);
    setMode("pause");
  }

  function lane(checkFirst: boolean) {
    const name = checkFirst ? `Check ${probe.probeHeaders} first` : "Row by row";
    const duration = checkFirst ? probeMs : originalMs;
    const run = Math.min(1, progress * maxMs / duration);
    const bulkJoin = checkFirst && probe.probeMatches < traceIds.length;
    const phase = !bulkJoin ? "individual" : run < probeFraction ? "probe" : "bulk";
    const accesses = checkFirst ? probe.pageAccesses : originalScan.pageAccesses;
    const matches = `${probe.probeMatches} of ${probe.probeHeaders}`;
    const result = !checkFirst ? `${originalScan.spanLookups.toLocaleString("en-US")} span lookups`
      : bulkJoin ? `${matches} qualify → bulk join` : `${matches} candidates qualify`;

    return <div className={styles.lane} role="group" aria-label={name}>
      <div className={styles.measure}><span>{name}</span><b>{milliseconds.format(duration)} ms</b></div>
      <div className={styles.meter}>
        <div style={{ width: `${duration * 100 / maxMs}%` }}><i style={{ transform: `scaleX(${run})` }} /></div>
      </div>
      <div className={styles.sequence} aria-hidden="true">
        <MlflowScan phase={phase} progress={run} showProbeLabel={false} />
        <Output ids={traceIds} complete={run === 1} selected={selected} />
      </div>
      <div className={styles.result}>{result}</div>
      <div className={styles.accesses}>{accesses.toLocaleString("en-US")} buffer accesses</div>
    </div>;
  }

  const id = traceIds[selected];
  return <>
    <div className={styles.lanes}>{lane(false)}{lane(true)}</div>
    <div className={styles.playback}>
      <button type="button" aria-label={playing ? "Pause playback" : finished ? "Replay" : "Play"}
        onClick={() => {
          if (finished) setPosition(0);
          setMode(playing ? "pause" : "play");
        }}>
        {playing ? <Pause size={16} /> : finished ? <RotateCcw size={16} /> : <Play size={16} />}
      </button>
      <input aria-label="Playback" type="range" min="0" max="1000" value={Math.round(progress * 1000)}
        aria-valuetext={`${Math.round(progress * 100)}%`} onChange={event => seek(event.target.valueAsNumber / 1000)} />
      <button type="button" className={styles.skip} onClick={() => seek(finished ? 0 : 1)}>
        {finished ? "Reset" : "Show result"}
      </button>
    </div>
    <div className={styles.match}>
      <span><Check size={17} />Same {traceIds.length} IDs, same order</span>
      <label>Trace {selected + 1}
        <input aria-label="Trace number" type="range" min="1" max={traceIds.length} value={selected + 1}
          aria-valuetext={`${selected + 1} of ${traceIds.length}, ID ending in ${id.slice(-5)}`}
          onChange={event => {
            setSelected(event.target.valueAsNumber - 1);
            seek(1);
          }} />
      </label>
      <span title={id}>…{id.slice(-5)}</span>
    </div>
    <p className={styles.note}>The scans are illustrative. Times are medians of six runs. Buffer counts include repeat visits.</p>
  </>;
}

export function MlflowExperiment() {
  const [hash, setHash] = useStudyHash();
  const { visits, runs, overview } = mlflowRuns(hash);
  const selected = runs.findIndex(run => run.hash === hash);
  const fresh = selected === 0;

  if (selected < 0) return <>
    <Comparison title="1 million synthetic traces" icon={Database}
      controls={<StudyToggle label="Measurement" options={["Query time", "Page visits"]}
        selected={visits ? 1 : 0} onChange={index => setHash(index ? "visits" : "")} />}
      note={visits
        ? "Visits include repeat reads of the same database page. Each queue has its own scale."
        : "Median of 6 runs. Each queue has its own scale."}
      verified annotation="100 of 100 IDs match">
      {runs.map((run, index) => {
        const { originalMs, originalScan, probeMs, probeScan } = queues[index];
        const { probeMatches, probeHeaders } = probeScan;
        const saved = originalScan.pageAccesses - probeScan.pageAccesses;
        const difference = saved < 0
          ? `${count.format(-saved)} fewer visits`
          : `${(100 * saved / originalScan.pageAccesses).toFixed(1)}% fewer visits`;
        return <BarComparison key={run.title} title={run.title} runHash={run.hash}
          subtitle={`${probeMatches || "None"} of the first ${probeHeaders} traces qualify.`}
          labels={["Row by row", `Check ${probeHeaders} first`]}
          values={visits ? [originalScan.pageAccesses, probeScan.pageAccesses] : [originalMs, probeMs]}
          format={visits ? count.format : value => `${milliseconds.format(value)} ms`}
          difference={visits ? difference : undefined} />;
      })}
    </Comparison>
    {visits ? <StudyFinding title="Where the reads go">
      On the fresh queue the extra check adds 302 page visits. Once the oldest 95% is archived,
      switching to a bulk join cuts page visits by 98.7%.
    </StudyFinding> : <StudyFinding title="Why the winner changes">
      With a fresh queue, the original query stops after 129 lookups. After heavy archiving it needs 853,678.
      Checking 200 traces first lets PostgreSQL switch to a bulk join when it finds no matches.
    </StudyFinding>}
  </>;

  return <InspectedRun backHash={overview}>
    <div className={styles.panel}>
      <div className={styles.controls}>
        <span>Archive queue</span>
        <StudyToggle label="Archive condition" options={["Fresh", "Oldest 95% archived"]}
          selected={selected} onChange={index => setHash(runs[index].hash)} />
      </div>
      <Benchmark key={fresh ? "fresh" : "archived"} fresh={fresh} />
    </div>
    <StudyFinding title={fresh ? "The original query wins on fresh data." : "The bulk search wins after heavy archiving."}>
      {fresh
        ? "The original query found 100 results in just 129 lookups. My version checked 200 candidates and skipped the bulk join, but still paid for compiling a more complex plan."
        : "The original query checked spans one trace at a time. My version found no matches in the first 200 candidates, then joined the tables in bulk. Both returned the same ordered batch."}
    </StudyFinding>
  </InspectedRun>;
}
