"use client";

import { memo, useEffect, useRef, useState } from "react";
import { FileCheck2, FileMinus2, FileX2, Pause, Play, RotateCcw } from "lucide-react";
import { mlflowBenchmark } from "@/data/mlflow-benchmark";
import { ArtworkWindow } from "./ArtworkWindow";
import { MlflowScan, probeFraction } from "./MlflowScan";
import { usePageVisible, useReducedMotion } from "./playback-preferences";

const { originalMs, fasterMs, originalScan, fasterScan, traceIds } = mlflowBenchmark;
const playbackRate = 1 / 8;
// Each attempt gets equal screen time. The study used variable retry delays.
const attemptMs = 1250;
const attempts = 8;
const batchSize = 10;
const speedup = (originalMs / fasterMs).toFixed(2);
const measuredTime = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ResultGrid = memo(function ResultGrid({ complete, selected }: { complete: boolean; selected: number }) {
  return <div className="mlflow-matrix" aria-hidden="true">
    {traceIds.map((id, index) => (
      <i key={id} className={complete && index === selected ? "mlflow-cell is-selected" : "mlflow-cell"}
        data-trace-id={complete ? id : undefined}
        data-tone={complete ? parseInt(id.slice(-1), 16) % 4 : undefined} />
    ))}
  </div>;
});

const SearchLane = memo(function SearchLane({ faster = false, time, selected }: {
  faster?: boolean; time: number; selected: number;
}) {
  const name = faster ? "Faster search" : "Original search";
  const duration = faster ? fasterMs : originalMs;
  const complete = time >= duration;
  const progress = time / duration;
  const probing = faster && progress < probeFraction;
  const scanPhase = faster ? (probing ? "probe" : "bulk") : "individual";
  const id = traceIds[selected];
  const pageVisits = faster ? fasterScan.pageAccesses : originalScan.pageAccesses;
  return <section className="mlflow-lane" role="group" aria-label={name}
    data-state={complete ? "complete" : "searching"} data-scan-phase={complete ? "done" : scanPhase}>
    <header className="mlflow-lane-heading">
      <h4 className="mlflow-label">{faster ? <><span>Probe → </span>Bulk search</> : "Row-by-row search"}</h4>
      {faster && complete && <strong className="mlflow-speedup">{speedup}× faster</strong>}
      <div className="mlflow-time">{complete ? measuredTime.format(duration) : Math.floor(time)} ms</div>
    </header>
    <div className="mlflow-timing" aria-hidden="true">
      <i style={{ transform: `scaleX(${time / originalMs})` }} />
    </div>
    <div className="mlflow-plan"><MlflowScan phase={scanPhase} progress={progress} /></div>
    <div className="mlflow-output">
      <span>{complete ? `${traceIds.length} found` : "Results"}</span>
      <div className="mlflow-grid-frame"><ResultGrid complete={complete} selected={selected} /></div>
    </div>
    <div className="mlflow-scan-total">
      {complete ? <>
        <span>{faster
          ? <>{fasterScan.eligibleRows.toLocaleString("en-US")} eligible<span> traces</span></>
          : <>{originalScan.spanLookups.toLocaleString("en-US")} <span>span </span>lookups</>}</span>
        <span className="mlflow-page-count">{pageVisits.toLocaleString("en-US")} <span>page </span>visits</span>
      </> : probing ? "Checking spans and tags" : faster ? "Scanning all three tables" : "Checking one trace at a time"}
    </div>
    <div className="mlflow-id">{complete ? <code title={id}>…{id.slice(-5)}</code> : "Waiting"}</div>
  </section>;
});

function RetryLane({ partial = false, attempt }: { partial?: boolean; attempt: number }) {
  const name = partial ? "Retry failed trace" : "Retry whole batch";
  const returned = partial ? batchSize - 1 : 0;
  const downloads = batchSize + (attempt - 1) * (partial ? 1 : batchSize);
  return <section className="mlflow-lane mlflow-retry" role="group" aria-label={name}>
    <header className="mlflow-lane-heading">
      <h4 className="mlflow-label">{name}</h4>
      <span className="mlflow-downloads">{downloads} downloads</span>
    </header>
    <div className="mlflow-files" aria-hidden="true">
      {Array.from({ length: batchSize }, (_, index) => {
        const damaged = index === batchSize - 1;
        const reads = partial && !damaged ? 1 : attempt;
        const Icon = damaged ? FileX2 : partial ? FileCheck2 : FileMinus2;
        return <div className="mlflow-file" data-damaged={damaged} key={index}>
          <Icon key={reads} strokeWidth={1.65} />
          <div className="mlflow-reads">
            {Array.from({ length: attempts }, (_, i) => <i key={i} data-read={i < reads} />)}
          </div>
        </div>;
      })}
    </div>
    <div className="mlflow-retry-result">
      <span>Trace {batchSize} unreadable</span><strong>{returned} returned</strong>
    </div>
  </section>;
}

function Benchmark() {
  const figure = useRef<HTMLElement>(null);
  const savedTime = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState(0);
  const [retries, setRetries] = useState(false);
  const reduceMotion = useReducedMotion();
  const visible = usePageVisible();
  const duration = retries ? attemptMs * (attempts - 1) : originalMs / playbackRate;
  const time = reduceMotion && !(retries && paused) ? duration : elapsed;
  const attempt = Math.floor(time / attemptMs) + 1;
  const searchMs = time * playbackRate;
  const finished = time >= duration;
  const running = inView && visible && !paused && !finished;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio >= 0.25), { threshold: 0.25 });
    if (figure.current) observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const offset = savedTime.current;
    function advance() {
      const next = Math.min(duration, offset + performance.now() - start);
      savedTime.current = next;
      setElapsed(next);
      const delay = retries ? Math.ceil(attemptMs - next % attemptMs) : 32;
      if (next < duration) timer = window.setTimeout(advance, delay);
    }
    let timer = window.setTimeout(advance, 0);
    return () => window.clearTimeout(timer);
  }, [running, duration, retries]);

  function restart(showRetries: boolean) {
    setRetries(showRetries);
    savedTime.current = 0;
    setElapsed(0);
    setSelected(0);
    setPaused(false);
  }

  function inspectAttempt(value: number) {
    setPaused(true);
    savedTime.current = (value - 1) * attemptMs;
    setElapsed(savedTime.current);
  }

  const ControlIcon = finished ? RotateCcw : paused ? Play : Pause;
  const controlLabel = finished ? "Replay benchmark" : paused ? "Resume benchmark" : "Pause benchmark";
  return (
    <figure ref={figure} className="mlflow-preview" aria-label="MLflow trace search and archive retries">
      <div className="mlflow-lanes">
        {retries ? <>
          <RetryLane attempt={attempt} />
          <RetryLane partial attempt={attempt} />
        </> : <>
          <SearchLane time={searchMs} selected={selected} />
          <SearchLane faster time={Math.min(searchMs, fasterMs)} selected={selected} />
        </>}
      </div>
      <footer className="mlflow-tools">
        <div className="mlflow-modes" role="group" aria-label="Benchmark">
          <button type="button" aria-pressed={!retries} onClick={() => retries && restart(false)}>Search</button>
          <button type="button" aria-pressed={retries} onClick={() => !retries && restart(true)}>Retries</button>
        </div>
        {retries ? <label className="mlflow-inspect">
          <span>Try {attempt} / {attempts}</span>
          <input type="range" aria-label="Download attempt" min={1} max={attempts} value={attempt}
            onChange={event => inspectAttempt(event.currentTarget.valueAsNumber)} />
        </label> : <label className="mlflow-inspect">
          <span><span className="mlflow-trace-label">Trace </span>{selected + 1} / {traceIds.length}</span>
          <input type="range" aria-label="Compare trace IDs" min={1} max={traceIds.length} value={selected + 1}
            disabled={searchMs < fasterMs} aria-valuetext={`Trace ${selected + 1} of ${traceIds.length}, ID ending in ${traceIds[selected].slice(-5)}`}
            onChange={event => setSelected(event.currentTarget.valueAsNumber - 1)} />
        </label>}
        {!reduceMotion && <button type="button" className="mlflow-play" aria-label={controlLabel} title={controlLabel}
          onClick={() => finished ? restart(retries) : setPaused(value => !value)}>
          <ControlIcon size={16} aria-hidden="true" />
        </button>}
      </footer>
      {!retries && <span className="mlflow-sr" role="status">{finished ? "Both searches returned the same 100 traces in the same order." : searchMs >= fasterMs ? "The faster search returned its 100 traces." : ""}</span>}
    </figure>
  );
}

export function MlflowArtwork() {
  return <ArtworkWindow name="MLflow" study="mlflow">
    <Benchmark />
  </ArtworkWindow>;
}
