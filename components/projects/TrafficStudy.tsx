import { mediaUrl } from "@/lib/media";
import Image from "next/image";
import { useState } from "react";
import { preload } from "react-dom";

const modelFigure = mediaUrl("/media/research/gcinf-model-architecture.png");

const turns = [
  { label: "Left", color: "#a33e21", path: "M166 204V142 Q166 86 110 86H0", share: 30 },
  { label: "Straight", color: "#144d9b", path: "M178 204V0", share: 50 },
  { label: "Right", color: "#5a439a", path: "M190 204V165 Q190 116 242 116H360", share: 20 },
];

export function Intersection({ running }: { running: boolean }) {
  if (running) preload(modelFigure, { as: "image", fetchPriority: "low" });
  return <>
    <svg className="traffic-map" viewBox="0 0 360 204" role="img" aria-label="Example traffic from the south. 30% turns left, 50% travels straight, 20% turns right.">
      <rect width="360" height="204" fill="#e5e8e0" />
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${i % 2 ? 360 : 0} ${i > 1 ? 204 : 0}) scale(${i % 2 ? -1 : 1} ${i > 1 ? -1 : 1})`}>
        <path fill="#cfd7cc" d="M0 0H49V39H22V49H0ZM60 0H108V25H60Z" />
        <path fill="#becdc1" d="M0 48H23V38H50V42H28V51H0ZM60 25H108V29H60Z" />
        <g fill="#9bbb9e"><circle cx="121" cy="23" r="8" /><circle cx="110" cy="45" r="10" /><circle cx="66" cy="47" r="7" /></g>
        <path fill="#fff" d="M0 61H107Q130 61 130 38V0H180V102H0Z" />
        <path fill="#cbd1d4" d="M0 65H107Q134 65 134 38V0H180V102H0Z" />
        <path stroke="white" strokeWidth="2" strokeDasharray="8 6" d="M0 82H101M155 0V37" />
        <path stroke="#f9f5d6" strokeWidth="2" d="M0 101H111M136 0V36" />
        <path stroke="white" strokeWidth="8" strokeDasharray="3 3" d="M112 67V102M136 43H180" />
      </g>)}
      {turns.map(turn => <g key={turn.label}>
        <path d={turn.path} fill="none" stroke={turn.color} strokeOpacity=".18" strokeWidth="10" />
        <path d={turn.path} fill="none" stroke={turn.color} strokeWidth="2.5" />
        {Array.from({ length: turn.share / 10 }, (_, i) => {
          const progress = (i + .5) / (turn.share / 10);
          return <g key={i} className="traffic-car" style={{ offsetPath: `path("${turn.path}")`, offsetDistance: `${100 * progress}%`, animationDelay: `-${6 * progress}s` }}>
            <rect x="-8" y="-4.5" width="16" height="9" rx="3" fill={turn.color} stroke="#fff" />
            <path d="M-4 -3V3M4 -3V3" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
          </g>;
        })}
      </g>)}
    </svg>
    <div className="turn-shares">
      {turns.map(turn => <span key={turn.label} style={{ color: turn.color, flexGrow: turn.share }}>
        {turn.label} {turn.share}%
      </span>)}
    </div>
  </>;
}

export function TrafficModel({ step }: { step: number }) {
  return <div className="traffic-architecture">
    <Image src={modelFigure} alt="Road connections and traffic history feed graph convolutions, then the Informer predicts turning shares."
      width={816} height={528} unoptimized style={{ clipPath: `inset(0 0 ${[37, 25, 0][step]}% 0)` }} />
  </div>;
}

// Table I, Jurong West simulation. Root mean square error in predicted turning ratios.
const forecasts = [
  { minutes: 15, gc: .1219, baseline: .1616 },
  { minutes: 30, gc: .1464, baseline: .1819 },
  { minutes: 45, gc: .1844, baseline: .2327 },
];

export function ErrorPlot({ horizon, pause }: { horizon: number; pause: () => void }) {
  const [chosen, choose] = useState<number | null>(null);
  const index = chosen ?? horizon;
  const current = forecasts[index];
  const x = (i: number) => 69 + 113 * i;
  const y = (error: number) => 162 - (error - .1) * 940;
  return <>
    <div className="forecast-figure">
      <div className="forecast-plot">
        <svg className="study-chart" viewBox="0 0 360 170" role="img" aria-label={`At ${current.minutes} minutes, GC-INF error ${current.gc}, STGCN error ${current.baseline}. Lower is better.`}>
          {[.1, .15, .2, .25].map(value => <g key={value}>
            <text x="0" y={y(value) + 4}>{value.toFixed(2)}</text>
            <path stroke="#d5dada" d={`M38 ${y(value)}H357`} />
          </g>)}
          <rect className="forecast-band" x="-31" width="62" height="166" fill="#e7e7e7" opacity=".55" style={{ transform: `translateX(${x(index)}px)` }} />
          {(["baseline", "gc"] as const).map(key => <g key={key} fill="currentColor" style={{ color: key === "gc" ? "#144d9b" : "#a02336" }}>
            <path d={forecasts.map((f, i) => `${i ? "L" : "M"}${x(i)} ${y(f[key])}`).join(" ")} stroke="currentColor" strokeWidth="2" strokeDasharray={key === "baseline" ? "6 4" : undefined} fill="none" />
            {forecasts.map((f, i) => <g key={i}>
              <circle cx={x(i)} cy={y(f[key])} r={index === i ? 5 : 3.5} stroke="white" strokeWidth="1.5" />
              <text x={x(i)} y={y(f[key]) + (key === "gc" ? 19 : -11)} textAnchor="middle">{f[key].toFixed(4)}</text>
            </g>)}
          </g>)}
          <path d="M49 10h22" stroke="#a02336" strokeDasharray="6 4" strokeWidth="2" />
          <text x="77" y="14" fill="#a02336">STGCN</text>
          <path d="M144 10h22" stroke="#144d9b" strokeWidth="2" />
          <text x="172" y="14" fill="#144d9b">GC-INF</text>
        </svg>
        <div className="study-switch" role="group" aria-label="Forecast horizon">
          {forecasts.map((f, i) => <button key={i} type="button" aria-pressed={index === i} onClick={() => { pause(); choose(i); }}>{f.minutes} min</button>)}
        </div>
      </div>
    </div>
    <div className="forecast-readout">Root mean square error falls from {current.baseline} to {current.gc} at {current.minutes} min.</div>
  </>;
}
