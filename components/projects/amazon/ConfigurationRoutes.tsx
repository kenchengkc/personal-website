"use client";

import Image from "next/image";
import { FileDiff, Pencil } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { routes, type Phase, type StageState } from "./forecast";
import styles from "./configuration-routes.module.css";

type Stage = { state: StageState; version: number | null; time: string };
type Props = {
  file: string;
  version: number;
  author: number;
  readers: readonly number[];
  phase: Phase;
  stages: readonly Stage[];
  run: number;
  activeStage: number | null;
  hopIndex: number | null;
  running: boolean;
  onSelect: (index: number) => void;
  onOpenFile: () => void;
};

const shortNames = ["Ingest", "Prepare", "Forecast", "Publish"];

function destination(stage: Stage, version: number, need: string) {
  switch (stage.state) {
    case "applied": return `v${stage.version} active · ${stage.time}`;
    case "staged": return `v${version} ready · use ${stage.time}`;
    case "waiting": return `Due ${stage.time} · on v${stage.version}`;
    case "delivering": return `Delivering v${version}`;
    default: return need;
  }
}

function placePaths(plot: HTMLDivElement, author: number) {
  const bounds = plot.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const graphic = plot.querySelector("svg")!;
  graphic.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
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
  graphic.querySelector("[data-push-path]")!.setAttribute("d",
    `M ${startX} ${startY} C ${startX} ${startY + 18} ${endX} ${endY - 18} ${endX} ${endY}`);
  const railX = origin.x + 7;
  const railY = origin.y + origin.h;
  for (const row of plot.querySelectorAll<HTMLElement>("[data-consumer]")) {
    const stops = Array.from(row.querySelectorAll("[data-service-stop]"), stop => {
      const box = relative(stop);
      return box.w ? box : relative(stop.querySelector("img")!);
    });
    const paths = graphic.querySelectorAll(`[data-lane="${row.dataset.consumer}"] path`);
    const target = relative(row.querySelector("[data-destination]")!);
    stops.forEach((stop, i) => {
      const y = stop.y + stop.h / 2;
      const previous = stops[i - 1];
      const bend = Math.max(0, Math.min(10, y - railY, stop.x - railX));
      const d = previous
        ? `M ${previous.x + previous.w} ${previous.y + previous.h / 2} C ${previous.x + previous.w + 10} ${previous.y + previous.h / 2} ${stop.x - 10} ${y} ${stop.x} ${y}`
        : `M ${railX} ${railY} V ${y - bend} Q ${railX} ${y} ${railX + bend} ${y} H ${stop.x}`;
      paths[i].setAttribute("d", d);
    });
    const last = stops[stops.length - 1];
    const x = last.x + last.w;
    const y = last.y + last.h / 2;
    const tip = target.y + target.h / 2;
    paths[stops.length].setAttribute("d", `M ${x} ${y} C ${x + 14} ${y} ${target.x - 10} ${tip} ${target.x} ${tip}`);
  }
}

function strokeReveal(path: SVGPathElement, reduced: boolean) {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  if (reduced) {
    path.style.strokeDashoffset = "0";
    return;
  }
  path.style.strokeDashoffset = `${length}`;
  path.getAnimations().forEach(animation => animation.cancel());
  path.animate(
    [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
    { duration: 560, easing: "cubic-bezier(.22, .8, .28, 1)", fill: "forwards" },
  );
}

export function ConfigurationRoutes({ file, version, author, readers, phase, stages, run, activeStage, hopIndex, running, onSelect, onOpenFile }: Props) {
  const FileAction = phase === "draft" ? Pencil : FileDiff;
  const fileLabel = phase === "draft" ? `Edit ${file}` : `View diff for ${file}`;
  const plotRef = useRef<HTMLDivElement>(null);
  const packetRef = useRef<Animation | undefined>(undefined);
  const drawn = useRef(new WeakSet<SVGPathElement>());
  const playRef = useRef(running);

  useLayoutEffect(() => {
    playRef.current = running;
  }, [running]);

  useLayoutEffect(() => {
    if (phase === "draft" || phase === "push") drawn.current = new WeakSet();
  }, [phase, version]);

  useLayoutEffect(() => {
    const plot = plotRef.current!;
    const dot = plot.querySelector<SVGCircleElement>("[data-packet]")!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastPath = "";

    const draw = () => {
      placePaths(plot, author);
      for (const path of plot.querySelectorAll<SVGPathElement>("path[data-done=true], path[data-current=true]")) {
        if (drawn.current.has(path) || !path.getAttribute("d")) continue;
        drawn.current.add(path);
        strokeReveal(path, motion.matches);
      }
      for (const path of plot.querySelectorAll<SVGPathElement>("path:not([data-done=true]):not([data-current=true])")) {
        drawn.current.delete(path);
        path.style.removeProperty("stroke-dasharray");
        path.style.removeProperty("stroke-dashoffset");
        path.getAnimations().forEach(animation => animation.cancel());
      }

      const path = plot.querySelector<SVGPathElement>("path[data-current=true]");
      const d = path?.getAttribute("d");
      if (!path || !d) {
        packetRef.current?.cancel();
        packetRef.current = undefined;
        lastPath = "";
        dot.style.visibility = "hidden";
        return;
      }
      if (d === lastPath) return;
      lastPath = d;
      packetRef.current?.cancel();
      const length = path.getTotalLength();
      const samples = Math.max(36, Math.ceil(length / 4));
      const frames = Array.from({ length: samples + 1 }, (_, i) => {
        const point = path.getPointAtLength(i * length / samples);
        return { transform: `translate(${point.x}px, ${point.y}px)`, offset: i / samples };
      });
      dot.style.visibility = "visible";
      dot.style.transform = frames[frames.length - 1].transform;
      if (!motion.matches) {
        packetRef.current = dot.animate(frames, {
          duration: 680,
          easing: "cubic-bezier(.3, .15, .25, 1)",
          fill: "forwards",
        });
        if (!playRef.current) packetRef.current.pause();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(plot);
    for (const el of plot.querySelectorAll("[data-origin],[data-consumer],[data-service-stop]")) observer.observe(el);
    const onMotionChange = () => { if (motion.matches) packetRef.current?.cancel(); };
    motion.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      packetRef.current?.cancel();
    };
  }, [author, file, phase, activeStage, hopIndex]);

  useLayoutEffect(() => {
    // Finished strokes and packets stay where they landed. play() would restart them.
    const settle = (animation: Animation) => {
      if (animation.playState === "finished" || animation.playState === "idle") return;
      if (running) animation.play();
      else animation.pause();
    };
    if (packetRef.current) settle(packetRef.current);
    for (const path of plotRef.current?.querySelectorAll("path") ?? []) path.getAnimations().forEach(settle);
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
          fill={phase === "push" ? "#ffca86" : "#a5fff0"} />
      </svg>
      <div className={styles.rail} role="group" aria-label="Forecast data flow. Choose a stage to edit its configurations."
        data-running={phase === "running" || phase === "complete"}>
        {routes.map(({ name }, index) => {
          const stage = stages[index];
          const lit = stage.state === "applied" || (phase === "running" && activeStage === index);
          return <button key={name} type="button" className={styles.stage}
            data-stage-index={index} data-lit={lit} aria-pressed={index === author}
            aria-label={name + (index === author ? ", revision author" : "")}
            disabled={phase !== "draft" && phase !== "complete"} onClick={() => onSelect(index)}>
            <span className={styles.fullName}>{name}</span><span className={styles.shortName}>{shortNames[index]}</span>
          </button>;
        })}
        {(phase === "running" || phase === "complete") && <div className={styles.railProgress} aria-hidden="true"
          data-run-progress={runReach} style={{ "--reach": runReach } as CSSProperties} />}
      </div>
      <div className={styles.originRow}>
        <button type="button" data-origin="" className={styles.origin} aria-label={fileLabel} title={fileLabel} onClick={onOpenFile}>
          <span className={styles.originLabel}>Shared configuration</span>
          <span className={styles.file}>{file}</span>
          <span key={version} className={styles.version}>v{version}</span>
          <FileAction size={12} aria-hidden="true" />
        </button>
        <span className={styles.run}>Run {run}<span className={styles.consumerCount}> · {readers.length} consumers</span></span>
      </div>
      <ul className={styles.rows} aria-label="Delivery routes by consuming repository">
        {readers.map(index => {
          const route = routes[index];
          const stage = stages[index];
          return <li key={index} className={styles.row} data-consumer={index} data-state={stage.state}>
            <div className={styles.waypoints}>
              {route.hops.map((hop, j) => <div key={hop.service} className={styles.hop}
                data-active={activeStage === index && phase === "delivering" && j === hopIndex}>
                <span data-service-stop="" className={styles.stop}>
                  <span className={styles.iconWrap}>
                    <Image data-service-icon="" className={styles.icon} src={`/images/amazon/${hop.service.toLowerCase()}.svg`}
                      width={27} height={27} unoptimized alt="" />
                  </span>
                  <span className={styles.service}>{hop.service === "CloudFormation" ? <>Cloud<wbr />Formation</> : hop.service}</span>
                </span>
                <span className={styles.action}>{hop.action}</span>
              </div>)}
            </div>
            <div className={styles.destination} data-destination="">
              <span className={styles.repo}>{route.repo}</span>
              <span key={stage.state + String(stage.version)} className={styles.description}>{destination(stage, version, route.need)}</span>
            </div>
          </li>;
        })}
      </ul>
    </div>
  </div>;
}
