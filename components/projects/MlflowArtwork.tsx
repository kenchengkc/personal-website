"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { mlflowBenchmark } from "@/data/mlflow-benchmark";
import { ArtworkWindow } from "./ArtworkWindow";
import { usePageVisible, useReducedMotion } from "./playback-preferences";

const { originalMs, fasterMs, traceIds } = mlflowBenchmark;
const playbackRate = 0.25;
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

function SearchLane({ name, duration, elapsed, selected }: {
  name: string; duration: number; elapsed: number; selected: number;
}) {
  const complete = elapsed >= duration;
  const time = Math.min(elapsed, duration);
  const id = traceIds[selected];
  return <section className="mlflow-lane" role="group" aria-label={name} data-state={complete ? "complete" : "searching"}>
    <h4 className="mlflow-label">{name}</h4>
    <div className="mlflow-time">{complete ? measuredTime.format(duration) : Math.floor(time)} <small>ms</small></div>
    <div className="mlflow-track" aria-hidden="true"><i style={{ transform: `scaleX(${time / originalMs})` }} /></div>
    <ResultGrid complete={complete} selected={selected} />
    <div className="mlflow-id">
      <span>{complete ? `${traceIds.length} found` : "Searching…"}</span>
      {complete && <code title={id}>…{id.slice(-5)}</code>}
    </div>
  </section>;
}

export function MlflowArtwork() {
  const figure = useRef<HTMLElement>(null);
  const savedTime = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState(0);
  const reduceMotion = useReducedMotion();
  const visible = usePageVisible();
  const time = reduceMotion ? originalMs : elapsed;
  const finished = time >= originalMs;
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
      const next = Math.min(originalMs, offset + (performance.now() - start) * playbackRate);
      savedTime.current = next;
      setElapsed(next);
      if (next < originalMs) timer = window.setTimeout(advance, 32);
    }
    let timer = window.setTimeout(advance, 0);
    return () => window.clearTimeout(timer);
  }, [running]);

  function togglePlayback() {
    if (finished) {
      savedTime.current = 0;
      setElapsed(0);
      setSelected(0);
      setPaused(false);
    } else {
      setPaused(value => !value);
    }
  }

  const ControlIcon = finished ? RotateCcw : paused ? Play : Pause;
  const controlLabel = finished ? "Replay benchmark" : paused ? "Resume benchmark" : "Pause benchmark";
  return <ArtworkWindow name="MLflow" title="MLflow · Trace search">
    <figure ref={figure} className="mlflow-preview" aria-label="MLflow search times and ordered trace results">
      <div className="mlflow-lanes">
        <SearchLane name="Original search" duration={originalMs} elapsed={time} selected={selected} />
        <SearchLane name="Faster search" duration={fasterMs} elapsed={time} selected={selected} />
      </div>
      <footer className="mlflow-tools">
        <label className="mlflow-inspect">
          <span>Trace {selected + 1} / {traceIds.length}</span>
          <input type="range" aria-label="Compare trace IDs" min={1} max={traceIds.length} value={selected + 1}
            disabled={time < fasterMs} aria-valuetext={`Trace ${selected + 1} of ${traceIds.length}, ID ending in ${traceIds[selected].slice(-5)}`}
            onChange={event => setSelected(event.currentTarget.valueAsNumber - 1)} />
        </label>
        {!reduceMotion && <button type="button" className="mlflow-play" aria-label={controlLabel} title={controlLabel} onClick={togglePlayback}>
          <ControlIcon size={16} aria-hidden="true" />
        </button>}
      </footer>
      <span className="mlflow-sr" role="status">{finished ? "Both searches returned the same 100 traces in the same order." : time >= fasterMs ? "The faster search returned its 100 traces." : ""}</span>
    </figure>
  </ArtworkWindow>;
}
