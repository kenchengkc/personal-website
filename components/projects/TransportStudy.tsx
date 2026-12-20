import { memo, useState } from "react";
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
  const x = (value: number) => 58 + 45 * (value - 94);
  return <>
    <svg className="study-chart" viewBox="0 0 360 208" role="img" aria-label="Volatility share of the distance between groups of returns, ranging from 95.27% to 97.53%.">
      {[94, 95, 96, 97, 98, 99, 100].map(value => <g key={value}>
        <path d={`M${x(value)} 6V162`} stroke="#d2d8db" />
        <text x={x(value)} y="182" textAnchor="middle">{value}%</text>
      </g>)}
      {funds.map(({ ticker, scale }, i) => <g key={ticker} transform={`translate(0 ${24 + 40 * i})`}>
        <text y="5">{ticker}</text>
        <path d="M58 0H328" stroke="#d2d8db" strokeDasharray="3 4" />
        <circle className={entering ? "study-point" : undefined} style={{ animationDelay: `${i * 155}ms` }} cx={x(scale)} r="6" fill="#2863a5" />
        <text x={x(scale) + 12} y="5" fill="#224f83" stroke="white" strokeWidth="5" paintOrder="stroke">{scale}%</text>
      </g>)}
      <text x="193" y="204" textAnchor="middle">Share of the gap explained by volatility</text>
    </svg>
  </>;
}

const samples = Array.from({ length: 121 }, (_, i) => {
  const x = 66 + 2.4 * i;
  return { command: `${i ? "L" : "M"}${x} `, offset: x - 210 };
});

function bell(width: number, base: number) {
  let curve = "";
  for (const { command, offset } of samples) {
    const y = base - 1560 / width * Math.exp(-.5 * (offset / width) ** 2);
    curve += command + y.toFixed(2);
  }
  return curve;
}

const periodA = <g fill="#2863a5" stroke="#2863a5">
  <path d={bell(24, 70)} fillOpacity=".15" strokeWidth="2.2" />
  <text x="0" y="74" stroke="none">Period A</text>
  <path d="M56 70H354" opacity=".65" />
</g>;
const links = Array.from({ length: 25 }, (_, i) => {
  const offset = (i - 12) * 4.8;
  const start = 210 + offset;
  return {
    offset, start, curve: `M${start} 70C${start} 120 `,
    delay: { animationDelay: `${-i * .04}s` },
  };
});
const startPoints = links.map(({ start }) => `M${start} 70h0`).join("");

// Two centered normal distributions. Equal standard scores identify equal percentiles.
const Percentiles = memo(function Percentiles({ ratio }: { ratio: number }) {
  // Only the traveling dots need separate paths. A round cap on a zero-length
  // segment paints each endpoint without a separate circle to update.
  let endPoints = "";
  const paths = [];
  for (const { curve, offset } of links) {
    const end = (210 + offset * ratio).toFixed(2);
    endPoints += `M${end} 183h0`;
    paths.push(`${curve}${end} 107 ${end} 183`);
  }
  return (
    <svg className="study-chart" viewBox="0 0 360 208" role="img" aria-label={`Matching percentiles across two distributions. The second has ${ratio.toFixed(1)} times the volatility of the first.`}>
      {[90, 150, 210, 270, 330].map(x => <path key={x} d={`M${x} 2V191`} stroke="#dce0e1" strokeDasharray="3 4" />)}
      {periodA}
      <g fill="#b35415" stroke="#b35415">
        <path d={bell(24 * ratio, 183)} fillOpacity=".15" strokeWidth="2.2" />
        <text x="0" y="187" stroke="none">Period B</text>
        <path d="M56 183H354" opacity=".65" />
      </g>
      <path d={paths.join("")} fill="none" stroke="#686058" opacity=".35" />
      <g strokeLinecap="round" stroke="#b35415" fill="none">
        {paths.map((path, i) => (
          <path key={i} className="transport-dot" d={path} pathLength="100" strokeWidth="3.5" strokeDasharray=".1 100" style={links[i].delay} />
        ))}
        <path d={startPoints} strokeWidth="3.8" stroke="#2863a5" />
        <path d={endPoints} strokeWidth="3.8" />
      </g>
      <text x="66" y="204">Loss</text>
      <text x="210" y="204" textAnchor="middle">Zero return</text>
      <text x="354" y="204" textAnchor="end">Gain</text>
    </svg>
  );
});

export function TransportStudy({ results, scaled, motion, pause }: {
  results: boolean; scaled: boolean; motion: ArtworkMotion; pause: () => void;
}) {
  const [manual, setManual] = useState<number | null>(null);
  const automatic = useGlide(scaled ? 1 : 2, manual === null ? glideMode(motion) : "pause", 1900);
  const ratio = manual ?? automatic;
  if (results) return <ScaleResults running={motion.running} />;
  return <>
    <Percentiles ratio={ratio} />
    <label className="study-key">Volatility of B vs. A
      <input type="range" min="1" max="2" step=".01" value={ratio} aria-label="Period B relative volatility" onFocus={pause}
        onChange={event => { pause(); setManual(event.target.valueAsNumber); }} />
      <output>{ratio.toFixed(2)}×</output>
    </label>
  </>;
}
