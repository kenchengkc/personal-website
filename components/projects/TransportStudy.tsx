import { useState } from "react";
import type { ArtworkMotion } from "./AnimatedArtwork";
import { glideMode, useGlide } from "./glide";

const funds = [
  { ticker: "QQQ", scale: 97.53 },
  { ticker: "TLT", scale: 96.76 },
  { ticker: "GLD", scale: 95.63 },
  { ticker: "HYG", scale: 95.27 },
];

function ScaleResults({ running }: { running: boolean }) {
  const [entering] = useState(running);
  const x = (value: number) => 56 + 39 * (value - 94);
  return <>
    <svg className="study-chart" viewBox="0 0 360 190" role="img" aria-label="Volatility share of the distance between groups of returns, ranging from 95.27% to 97.53%.">
      {[94, 95, 96, 97, 98, 99, 100].map(value => <g key={value}>
        <path d={`M${x(value)} 6V162`} stroke="#d2d8db" />
        <text x={x(value)} y="182" textAnchor="middle">{value}%</text>
      </g>)}
      {funds.map(({ ticker, scale }, i) => <g key={ticker} transform={`translate(0 ${24 + 40 * i})`}>
        <text y="5">{ticker}</text>
        <path d="M56 0H290" stroke="#d2d8db" strokeDasharray="3 4" />
        <circle className={entering ? "study-point" : undefined} style={{ animationDelay: `${i * 155}ms` }} cx={x(scale)} r="6" fill="#2863a5" />
        <text x="360" y="5" textAnchor="end" fontWeight="600">{scale}%</text>
      </g>)}
    </svg>
    <div className="study-key">Distance between market regimes (squared W₂)</div>
  </>;
}

// Two centered normal distributions. Equal standard scores identify equal percentiles.
function bell(width: number, base: number) {
  return Array.from({ length: 121 }, (_, i) => {
    const x = 3 * i;
    const y = base - 1950 / width * Math.exp(-.5 * ((x - 180) / width) ** 2);
    return `${i ? "L" : "M"}${x} ${y.toFixed(2)}`;
  }).join("");
}

export function TransportStudy({ results, scaled, motion, pause }: {
  results: boolean; scaled: boolean; motion: ArtworkMotion; pause: () => void;
}) {
  const [manual, setManual] = useState<number | null>(null);
  const automatic = useGlide(scaled ? 1 : 2, glideMode(motion), 1900);
  const ratio = manual ?? automatic;
  if (results) return <ScaleResults running={motion.running} />;
  return <>
    <svg className="study-chart" viewBox="0 0 360 208" role="img" aria-label={`Matching percentiles across two distributions. The second has ${ratio.toFixed(1)} times the volatility of the first.`}>
      {[60, 120, 180, 240, 300].map(x => <path key={x} d={`M${x} 2V191`} stroke="#dce0e1" strokeDasharray="3 4" />)}
      {[1, ratio].map((scale, i) => {
        const base = i ? 183 : 70;
        const curve = bell(30 * scale, base);
        return <g key={i} fill="currentColor" style={{ color: i ? "#b35415" : "#2863a5" }}>
          <path d={`${curve}Z`} opacity=".15" />
          <path d={curve} fill="none" stroke="currentColor" strokeWidth="2.2" />
          <text x="3" y={base - 45} fontWeight="600">Period {i ? "B" : "A"}</text>
        </g>;
      })}
      {Array.from({ length: 25 }, (_, i) => {
        const offset = (i - 12) * 6;
        const start = 180 + offset;
        const end = 180 + offset * ratio;
        const path = `M${start} 70C${start} 120 ${end} 107 ${end} 183`;
        return <g key={i}>
          <path d={path} fill="none" stroke="#686058" opacity=".35" />
          <path className="transport-dot" d={path} pathLength="100" strokeLinecap="round" strokeWidth="3.5" stroke="#b35415" strokeDasharray=".1 100" fill="none" style={{ animationDelay: `${-i * .04}s` }} />
          <circle cx={start} cy="70" r="1.9" fill="#2863a5" />
          <circle cx={end} cy="183" r="1.9" fill="#b35415" />
        </g>;
      })}
      <text x="1" y="204">Loss</text><text x="180" y="204" textAnchor="middle">0</text><text x="359" y="204" textAnchor="end">Gain</text>
    </svg>
    <label className="study-key">Volatility of B
      <input type="range" min="1" max="2" step=".01" value={ratio} aria-label="Period B relative volatility" onFocus={pause}
        onChange={event => { pause(); setManual(event.target.valueAsNumber); }} />
      <strong>{ratio.toFixed(2)}×</strong>
    </label>
  </>;
}
