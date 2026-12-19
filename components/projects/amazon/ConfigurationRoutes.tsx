"use client";

import Image from "next/image";
import { ChartNoAxesCombined, Check, Database, FileDiff, FileJson, ListFilter, Pencil, Upload } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { files, routes, type FileId, type Phase, type StageState, type Value } from "./forecast";
import styles from "./configuration-routes.module.css";

type Stage = { state: StageState; version: number | null; time: string };
type Props = {
  id: FileId;
  original: Value;
  draft: Value | null;
  version: number;
  author: number;
  phase: Phase;
  stages: readonly Stage[];
  activeStage: number | null;
  hopIndex: number | null;
  running: boolean;
  onSelect: (index: number) => void;
  onOpenFile: () => void;
};

const shortNames = ["Ingest", "Prepare", "Forecast", "Publish"];
const stageIcons = [Database, ListFilter, ChartNoAxesCombined, Upload];

function formatValue(id: FileId, value: Value | null) {
  if (value === null) return "—";
  if (typeof value === "string") return value.toUpperCase();
  const unit = id === "input" ? "day" : "week";
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

function destination(stage: Stage, value: string, nextVersion: number) {
  switch (stage.state) {
    case "applied": return `v${stage.version} · ${stage.time}`;
    case "staged": return `v${nextVersion} ready`;
    case "delivering": return `Sending v${nextVersion}`;
    default: return `v${stage.version} · ${value}`;
  }
}

function placePaths(plot: HTMLDivElement, author: number) {
  const bounds = plot.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const graphic = plot.querySelector("svg")!;
  const relative = (element: Element) => {
    const box = element.getBoundingClientRect();
    return { x: box.left - bounds.left, y: box.top - bounds.top, w: box.width, h: box.height };
  };
  const origin = relative(plot.querySelector("[data-origin]")!);
  const button = relative(plot.querySelector(`[data-stage-index="${author}"]`)!);
  const startX = button.x + button.w / 2;
  const startY = button.y + button.h;
  const endX = origin.x + origin.w / 2;
  const endY = origin.y;
  const bend = Math.min(26, endY - startY);
  const connectors: [Element, string][] = [[graphic.querySelector("[data-push-path]")!,
    `M ${startX} ${startY} C ${startX} ${startY + bend} ${endX} ${startY} ${endX} ${startY + bend} V ${endY}`]];
  for (const row of plot.querySelectorAll<HTMLElement>("[data-consumer]")) {
    const paths = graphic.querySelectorAll(`[data-lane="${row.dataset.consumer}"] path`);
    const stops = row.querySelectorAll("[data-service-stop], [data-destination]");
    let x = origin.x + origin.w;
    let y = origin.y + origin.h / 2;
    stops.forEach((element, index) => {
      const stop = relative(element);
      const tip = stop.y + stop.h / 2;
      const mid = (x + stop.x) / 2;
      connectors.push([paths[index], `M ${x} ${y} C ${mid} ${y} ${mid} ${tip} ${stop.x} ${tip}`]);
      x = stop.x + stop.w;
      y = tip;
    });
  }
  // Measure every stop before changing any path, so the next read doesn't force layout.
  graphic.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
  for (const [path, d] of connectors) path.setAttribute("d", d);
}

const hopMotion = { duration: 680, easing: "cubic-bezier(.3, .15, .25, 1)", fill: "forwards" } as const;

export function ConfigurationRoutes({ id, original, draft, version, author, phase, stages, activeStage, hopIndex, running, onSelect, onOpenFile }: Props) {
  const { name: file, readers } = files[id];
  const changed = draft !== null && original !== draft;
  const revision = version + Number(changed);
  const FileAction = phase === "draft" ? Pencil : FileDiff;
  const fileLabel = phase === "draft" ? `Edit ${file}` : `View diff for ${file}`;
  const plotRef = useRef<HTMLDivElement>(null);
  const hopAnimations = useRef<Animation[]>([]);
  const playRef = useRef(running);

  useLayoutEffect(() => {
    playRef.current = running;
  }, [running]);

  useLayoutEffect(() => {
    const plot = plotRef.current!;
    const dot = plot.querySelector<SVGCircleElement>("[data-packet]")!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastPath = "";

    const cancel = () => {
      for (const animation of hopAnimations.current) animation.cancel();
      hopAnimations.current = [];
    };
    const draw = () => {
      placePaths(plot, author);
      const path = plot.querySelector<SVGPathElement>("path[data-current=true]");
      const d = path?.getAttribute("d");
      if (!path || !d) {
        dot.style.visibility = "hidden";
        return;
      }
      if (d === lastPath) return;
      lastPath = d;
      // Resizing the window changes the path, but the packet stays at the same point in its journey.
      const elapsed = hopAnimations.current[0]?.currentTime ?? 0;
      cancel();
      const length = path.getTotalLength();
      const end = path.getPointAtLength(length);
      dot.style.visibility = "visible";
      dot.style.transform = `translate(${end.x}px, ${end.y}px)`;
      if (motion.matches) return;

      const samples = Math.max(36, Math.ceil(length / 4));
      const frames = Array.from({ length: samples + 1 }, (_, i) => {
        const point = path.getPointAtLength(i * length / samples);
        return { transform: `translate(${point.x}px, ${point.y}px)`, offset: i / samples };
      });
      hopAnimations.current = [
        path.animate({ strokeDasharray: [length, length], strokeDashoffset: [length, 0] }, hopMotion),
        dot.animate(frames, hopMotion),
      ];
      for (const animation of hopAnimations.current) {
        animation.currentTime = elapsed;
        if (!playRef.current) animation.pause();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(plot);
    for (const el of plot.querySelectorAll("[data-origin],[data-consumer],[data-service-stop]")) observer.observe(el);
    const onMotionChange = () => { if (motion.matches) cancel(); };
    motion.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      cancel();
    };
  }, [author, file, phase, activeStage, hopIndex]);

  useLayoutEffect(() => {
    // Finished strokes and packets stay where they landed. play() would restart them.
    for (const animation of hopAnimations.current) {
      if (animation.playState === "finished" || animation.playState === "idle") continue;
      if (running) animation.play();
      else animation.pause();
    }
  }, [running]);

  // The forecast run visits every stage. Delivery state stays limited to the file's readers.
  const runReach = phase === "complete" ? 1
    : phase === "running" && activeStage !== null ? (activeStage + 1) / routes.length : 0;

  return <div className={styles.map} role="group" aria-label="Forecast pipeline and AWS configuration delivery routes">
    <div className={styles.plot} ref={plotRef}>
      <svg className={styles.graphic} aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <filter id="amazon-packet-glow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {readers.map(index => {
          const { state } = stages[index];
          const delivered = state === "staged" || state === "applied";
          const currentStop = activeStage === index && phase === "delivering" ? hopIndex : null;
          const hops = routes[index].hops.length;
          return <g key={index} data-lane={index}>
            {Array.from({ length: hops + 1 }, (_, j) =>
              <path key={j} data-done={delivered || (currentStop !== null && j <= currentStop)}
                data-current={currentStop === j || (phase === "arrival" && activeStage === index && j === hops)} />)}
          </g>;
        })}
        <path data-push-path="" data-current={phase === "push"} />
        <circle data-packet="" r="3.6" visibility="hidden" filter="url(#amazon-packet-glow)"
          fill={phase === "push" ? "#ffaf32" : "#b9dcff"} />
      </svg>
      <div className={styles.rail} role="group" aria-label="Forecast data flow. Choose a stage to edit its configurations."
        data-running={phase === "running" || phase === "complete"}>
        {routes.map(({ name }, index) => {
          const Icon = stageIcons[index];
          const lit = (index + 1) / routes.length <= runReach;
          return <button key={name} type="button" className={styles.stage}
            data-stage-index={index} data-lit={lit} aria-pressed={index === author}
            aria-label={name + (index === author ? ", revision author" : "")}
            disabled={phase !== "draft" && phase !== "complete"} onClick={() => onSelect(index)}>
            <Icon size={16} aria-hidden="true" />
            <span className={styles.fullName}>{name}</span><span className={styles.shortName}>{shortNames[index]}</span>
          </button>;
        })}
        {(phase === "running" || phase === "complete") && <div className={styles.railProgress} aria-hidden="true"
          data-run-progress={runReach} style={{ "--reach": runReach } as CSSProperties} />}
      </div>
      <button type="button" data-origin="" className={styles.origin} aria-label={fileLabel} title={fileLabel} onClick={onOpenFile}>
        <span className={styles.header}>
          <FileJson size={16} aria-hidden="true" />
          <span key={revision} className={styles.version}>v{revision}</span>
          <FileAction size={13} aria-hidden="true" />
        </span>
        <span className={styles.file}>{file}</span>
        {changed && <span className={styles.removed}>− {formatValue(id, original)}</span>}
        <span className={styles.added}>{changed && "+ "}{formatValue(id, draft)}</span>
      </button>
      <ul className={styles.rows} aria-label="Delivery routes by consuming repository">
        {readers.map(index => {
          const route = routes[index];
          const stage = stages[index];
          return <li key={index} className={styles.row} data-consumer={index} data-state={stage.state}>
            <div className={styles.waypoints}>
              {route.hops.map((hop, j) => <div key={hop.service} className={styles.hop}
                title={`${hop.service} · ${hop.action}`}
                data-active={activeStage === index && phase === "delivering" && j === hopIndex}>
                <Image data-service-stop="" data-service-icon="" className={styles.icon} src={`/images/amazon/${hop.service.toLowerCase()}.svg`}
                  width={32} height={32} unoptimized alt="" />
                <span className={styles.service}>{hop.service}</span>
                <span className={styles.action}>{hop.action}</span>
              </div>)}
            </div>
            <div className={styles.destination} data-destination="">
              <span className={styles.repo}>{route.repo}</span>
              <span key={stage.state + String(stage.version)} className={styles.description}>
                {stage.state === "applied" && <Check size={13} aria-hidden="true" />}
                {destination(stage, formatValue(id, original), revision)}
              </span>
            </div>
          </li>;
        })}
      </ul>
    </div>
  </div>;
}
