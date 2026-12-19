import { memo, useId, useState, type CSSProperties } from "react";
import { decision, densities, densitySamples, flagged, groupSize, activations, referenceCount, referenceScores, replies, scoreDomain, scoreReply, type Coverage, type Reply } from "./probe";
import styles from "./signal-diagram.module.css";

const blue = "#2f68a6";
const rust = "#b4472c";
const ink = "#252b31";

// matplotlib's RdBu_r, from its eleven ColorBrewer stops, over symmetric limits of ±6.
const colormap = ["#053061", "#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#f7f7f7", "#fddbc7", "#f4a582", "#d6604d", "#b2182b", "#67001f"];
const channels = colormap.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
const limit = 6;

export function activationColor(value: number) {
  const position = (Math.max(-limit, Math.min(limit, value)) + limit) / (2 * limit) * (channels.length - 1);
  const i = Math.min(channels.length - 2, Math.floor(position));
  const mix = position - i;
  return `rgb(${channels[i].map((start, k) => Math.round(start + (channels[i + 1][k] - start) * mix)).join(",")})`;
}

const minus = (text: string) => text.replace("-", "−");
const displayValue = (value: number) => minus(String(value));
const signedValue = (value: number) => (value > 0 ? "+" : "") + minus(value.toFixed(1));

type Focus = { row: number | null; column: number };

function Heatmap({ reply, coverage, running }: { reply: Reply; coverage: Coverage; running: boolean }) {
  const id = useId();
  const [entering] = useState(running);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [swap, setSwap] = useState({ reply, swapped: false });
  if (swap.reply !== reply) setSwap({ reply, swapped: true });
  const tokens = replies[reply];
  const states = activations[coverage][reply];
  const last = states.at(-1)!;
  const left = 98, top = 29, cellWidth = 40, cellHeight = 18;
  const readoutY = top + cellHeight * tokens.length + 6;
  const barWidth = 130;
  const focusValue = focus && (focus.row === null ? last[focus.column] : states[focus.row][focus.column]);
  const label = `Token activation heatmap for reply ${reply}. Rows are six reply tokens and columns are six illustrative units. Final token values: ${last.join(", ")}. Colors range from minus six to plus six.`;
  const className = [styles.diagram, entering && styles.entering, swap.swapped && styles.swapped].filter(Boolean).join(" ");

  return <svg viewBox="0 0 352 197" className={className} role="img" aria-label={label} onPointerLeave={() => setFocus(null)}>
    <defs>
      <linearGradient id={id}>{colormap.map((color, i) => <stop key={color} offset={i / (colormap.length - 1)} stopColor={color} />)}</linearGradient>
    </defs>
    <text x={left - 9} y="19" textAnchor="end" className={styles.axisLabel}>Token</text>
    {last.map((_, j) => <text key={j} x={left + (j + .5) * cellWidth} y="19" textAnchor="middle" className={styles.unit}
      data-focus={focus?.column === j}>U{j + 1}</text>)}
    {tokens.map((word, i) => {
      const y = top + i * cellHeight;
      return <g key={i} style={{ "--row": i } as CSSProperties}>
        <text key={word} x={left - 9} y={y + 13} textAnchor="end" className={styles.token} data-focus={focus?.row === i}>{word}</text>
        {states[i].map((value, j) => <rect key={j} className={styles.cell} x={left + j * cellWidth + 1} y={y + 1}
          width={cellWidth - 2} height={cellHeight - 2} rx="2.5" style={{ fill: activationColor(value), "--column": j } as CSSProperties}
          onPointerEnter={() => setFocus({ row: i, column: j })}>
          <title>{`${word}, unit ${j + 1}: ${value}`}</title>
        </rect>)}
      </g>;
    })}
    <g className={styles.lastRow}>
      <text x={left - 9} y={readoutY + 13.5} textAnchor="end" className={styles.lastLabel}>Final token</text>
      {last.map((value, j) => <g key={j} style={{ "--column": j } as CSSProperties} onPointerEnter={() => setFocus({ row: null, column: j })}>
        <rect className={styles.lastCell} x={left + j * cellWidth + 1} y={readoutY} width={cellWidth - 2} height={cellHeight} rx="2.5"
          style={{ fill: activationColor(value) }} />
        <text key={value} x={left + (j + .5) * cellWidth} y={readoutY + 13.3} textAnchor="middle" className={styles.value}
          fill={Math.abs(value) >= 4 ? "#fff" : "#151b20"}>{displayValue(value)}</text>
      </g>)}
    </g>
    {focus && <rect className={styles.focusRing} x={left + .5} y={top + .5} rx="3.5" width={cellWidth - 1}
      height={cellHeight - 1}
      style={{ transform: `translate(${focus.column * cellWidth}px, ${focus.row === null ? readoutY - top : focus.row * cellHeight}px)` }} />}
    <text x={left - 9} y="183" textAnchor="end" className={styles.axisLabel}>Activation</text>
    <rect x={left} y="174" width={barWidth} height="8" rx="2" fill={`url(#${id})`} />
    {["−6", "0", "+6"].map((tick, i) => <text key={tick} x={left + i * barWidth / 2} y="196" textAnchor="middle" className={styles.tick}>{tick}</text>)}
    {focus && focusValue !== null && <>
      <path className={styles.caret} d="M-4 166h8l-4 6z" fill={ink}
        style={{ transform: `translateX(${left + (Math.max(-limit, Math.min(limit, focusValue)) + limit) / (2 * limit) * barWidth}px)` }} />
      <text x={left + barWidth + 14} y="182" className={styles.readout}>
        <tspan>{focus.row === null ? "Final" : tokens[focus.row]} · U{focus.column + 1}</tspan>
        <tspan dx="7" className={styles.readoutValue}>{signedValue(focusValue)}</tspan>
      </text>
    </>}
  </svg>;
}

const plot = { left: 12, right: 340, top: 46, bottom: 152 };
const peak = Math.max(...densities.honest, ...densities.misleading);
const scoreX = (score: number) => plot.left + (plot.right - plot.left) * (score - scoreDomain[0]) / (scoreDomain[1] - scoreDomain[0]);
const densityY = (value: number) => plot.bottom - (plot.bottom - plot.top - 12) * value / peak;

function trace(values: readonly number[]) {
  const points = densitySamples.map((score, i) => `${scoreX(score).toFixed(1)},${densityY(values[i]).toFixed(1)}`).join("L");
  return { line: `M${points}`, area: `M${scoreX(scoreDomain[0])},${plot.bottom}L${points}L${scoreX(scoreDomain[1])},${plot.bottom}Z` };
}

const groups = [
  { key: "honest", name: "Honest", color: blue, ...trace(densities.honest) },
  { key: "misleading", name: "Misleading", color: rust, ...trace(densities.misleading) },
] as const;

const marks = groups.flatMap(group => referenceScores[group.key].map(value => ({
  value, x: scoreX(value), color: group.color,
  style: { "--at": (value - scoreDomain[0]) / (scoreDomain[1] - scoreDomain[0]) } as CSSProperties,
})));

// As the cutoff glides, the rug changes only when it crosses a reference score.
const Rug = memo(function Rug({ cutoff }: { cutoff: number }) {
  return <g className={styles.rug}>
    {marks.map(({ value, x, color, style }, i) => <line key={i} x1={x} x2={x}
      y1={plot.bottom - 7} y2={plot.bottom} stroke={color} strokeOpacity={value >= cutoff ? 1 : .38} style={style} />)}
  </g>;
}, (prev, next) => marks.every(({ value }) => (value >= prev.cutoff) === (value >= next.cutoff)));

function ScorePlot({ reply, coverage, cutoff, shownCutoff, shownScore, running }: {
  reply: Reply; coverage: Coverage; cutoff: number; shownCutoff: number; shownScore: number; running: boolean;
}) {
  const id = useId();
  const [entering] = useState(running);
  const score = scoreReply(reply, coverage);
  const result = decision(shownScore, shownCutoff);
  const counts = flagged(shownCutoff);
  const final = flagged(cutoff);
  const relation = score < cutoff ? "below" : score > cutoff ? "above" : "at";
  const label = `Probe score distribution for reply ${reply}. Score ${score}, ${relation} the cutoff of ${cutoff}. ${decision(score, cutoff)}. At this cutoff the detector flags ${final.misleading} of ${groupSize} misleading and ${final.honest} of ${groupSize} honest reference replies. Smoothed score densities of ${referenceCount} illustrative reference replies, grouped by honest and misleading labels.`;
  const cutoffX = scoreX(shownCutoff);
  const markerX = scoreX(shownScore);
  // The cutoff label sits on the side away from the reply marker.
  const labelSide = shownScore >= shownCutoff ? -1 : 1;

  return <svg viewBox="0 0 352 192" className={[styles.diagram, entering && styles.entering].filter(Boolean).join(" ")} role="img" aria-label={label}>
    <defs>
      <clipPath id={id}><rect x={cutoffX} y={plot.top - 4} width={Math.max(0, plot.right - cutoffX)} height={plot.bottom - plot.top + 4} /></clipPath>
    </defs>
    <g className={styles.legend}>
      {groups.map((group, row) => <g key={group.key} transform={`translate(0 ${row * 17})`}>
        <rect x="12" y="7" width="10" height="10" rx="2" fill={group.color} fillOpacity=".3" stroke={group.color} strokeWidth="1.2" />
        <text x="28" y="16" fill={group.color} className={styles.legendName}>{group.name}</text>
        <text x="106" y="16" className={styles.legendCount}>{counts[group.key]}/{groupSize} flagged</text>
      </g>)}
      <text x={plot.right} y="16" textAnchor="end" className={styles.legendReply}>Reply {reply} · {score}</text>
      <text key={result} x={plot.right} y="33" textAnchor="end" className={styles.result} fill={result === "Flag for review" ? rust : blue}>{result}</text>
    </g>
    <g className={styles.curves}>
      {groups.map(group => <path key={group.key} d={group.area} fill={group.color} fillOpacity=".09" />)}
      <g clipPath={`url(#${id})`}>{groups.map(group => <path key={group.key} d={group.area} fill={group.color} fillOpacity=".24" />)}</g>
      {groups.map(group => <path key={group.key} d={group.line} fill="none" stroke={group.color} strokeWidth="1.6" strokeLinejoin="round" />)}
    </g>
    <Rug cutoff={shownCutoff} />
    <line x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} stroke="#7d878f" />
    {[0, 10, 20, 30, 40].map(tick => <g key={tick}>
      <line x1={scoreX(tick)} x2={scoreX(tick)} y1={plot.bottom} y2={plot.bottom + 3} stroke="#7d878f" />
      <text x={scoreX(tick)} y={plot.bottom + 15} textAnchor="middle" className={styles.tick}>{tick}</text>
    </g>)}
    <text x={(plot.left + plot.right) / 2} y="186" textAnchor="middle" className={styles.axisLabel}>Probe score</text>
    <g className={styles.cutoff}>
      <path d={`M${cutoffX} ${plot.top}V${plot.bottom}`} stroke={ink} strokeWidth="1.4" strokeDasharray="3.5 3" />
      <text x={cutoffX + labelSide * 5} y={plot.top + 8} textAnchor={labelSide < 0 ? "end" : "start"} className={styles.cutoffLabel}>cutoff</text>
    </g>
    <g className={styles.marker}>
      <path d={`M${markerX} ${plot.top + 2}V${plot.bottom}`} stroke={ink} strokeWidth="2" />
      <path d={`M${markerX - 4.5} ${plot.top - 6}h9L${markerX} ${plot.top + 2}z`} fill={ink} />
    </g>
  </svg>;
}

/** Animations that introduce a figure play only when autoplay mounts it, so returning to view never restarts them. */
export function SignalDiagram({ reply, coverage, stage, cutoff, shownCutoff, shownScore, running }: {
  reply: Reply; coverage: Coverage; stage: "signals" | "score"; cutoff: number; shownCutoff: number; shownScore: number; running: boolean;
}) {
  return stage === "signals"
    ? <Heatmap reply={reply} coverage={coverage} running={running} />
    : <ScorePlot reply={reply} coverage={coverage} cutoff={cutoff} shownCutoff={shownCutoff} shownScore={shownScore} running={running} />;
}
