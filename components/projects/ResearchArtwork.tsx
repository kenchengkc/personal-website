import { useId, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import asterSummary from "@/public/media/research/aster-summary.json";
import { AnimatedArtwork } from "./AnimatedArtwork";
import { ArtworkWindow } from "./ArtworkWindow";
import { ErrorPlot, Intersection, TrafficModel } from "./TrafficStudy";
import { TransportStudy } from "./TransportStudy";

export function StudyFigure({ title, source, links, children }: {
  title: string; source: string; links?: ReactNode; children: ReactNode;
}) {
  return <div className="study">
    <div className="study-head">
      <div className="study-source"><span>{source}</span>{links}</div>
      <h3>{title}</h3>
    </div>
    {children}
  </div>;
}

function OriginalFigure({ file, label, children }: { file: string; label: string; children: string }) {
  return <a className="research-figure-link" href={`/media/research/${file}`} target="_blank" rel="noreferrer"
    aria-label={`Open the full-size ${label}`}>{children}<ArrowUpRight size={13} aria-hidden="true" /></a>;
}

const transportSteps = [
  { label: "Returns", caption: "Match each return in a quiet period to the same percentile in a more volatile one." },
  { label: "Rescale", caption: "Give both periods the same volatility. In this example, their distributions line up." },
  { label: "Results", caption: "Across 600 five-session forecasts, the method showed no advantage over four simpler baselines." },
];
const transportTimeline = [
  { stage: 0, at: 0 }, { stage: 1, at: 4900 }, { stage: 1, at: 5300, scaled: true },
  { stage: 2, at: 9500 }, { stage: 2, at: 11000 },
];

export function WassersteinArtwork() {
  return <ArtworkWindow name="Wasserstein Regimes" title="Wasserstein">
    <AnimatedArtwork label="Comparing distributions of returns" steps={transportSteps} timeline={transportTimeline}>
      {(stage, frame, pause, _, motion) => <StudyFigure
        title={["Matching return percentiles", "Adjusting for volatility", "Volatility’s share of separation"][stage]}
        source={stage === 2 ? "Cross-asset study" : "Illustrative distributions"}
        links={<OriginalFigure file="wasserstein-cross-asset-comparison.png" label="Wasserstein cross-asset results figure">Figure</OriginalFigure>}>
        <TransportStudy key={stage} results={stage === 2} scaled={!!transportTimeline[frame].scaled} motion={motion} pause={pause} />
      </StudyFigure>}
    </AnimatedArtwork>
  </ArtworkWindow>;
}

const { full_budget: fullBudget, race } = asterSummary;
const candidates = race.pruned_trials + 1;
const budget = fullBudget.search_replications / candidates;
const screening = (race.search_replications - budget) / race.pruned_trials;
const saved = fullBudget.search_replications - race.search_replications;
const raceSteps = [
  { label: "Screen", caption: "Each column is a candidate. Both searches test all 16 on the same three samples." },
  { label: "Eliminate", caption: "Aster drops 15 candidates after three trials. The full search keeps testing all 16." },
  { label: "Compare", caption: "Both chose candidate 00. Totals exclude 100 independent audit evaluations per winner." },
];
const raceTimeline = [
  ...Array.from({ length: screening }, (_, i) => ({ at: i * 720, stage: 0, round: i + 1 })),
  ...Array.from({ length: budget - screening }, (_, i) => ({ at: 3800 + i * 175, stage: 1, round: screening + i + 1 })),
  { at: 9200, stage: 2, round: budget },
];

function Allocation({ early, round, stage }: { early: boolean; round: number; stage: number }) {
  const id = useId();
  const rows = early ? Math.min(screening, round) : round;
  const count = race.pruned_trials * rows + round;
  const label = early ? "Aster" : "Full search";
  return <div className="allocation">
    <div><strong>{label}</strong><span>{count}</span></div>
    <svg viewBox="0 0 160 165" role="img" aria-label={`${label}, ${count} evaluations. Candidate 00 gets ${round}, the others get ${rows} each.`}>
      <defs>
        <pattern id={id} width="10" height="6" patternUnits="userSpaceOnUse">
          <rect x="1.5" y="1" width="7" height="4" rx=".3" fill="white" />
        </pattern>
        <mask id={`${id}-dots`}><rect width="160" height="162" fill={`url(#${id})`} /></mask>
      </defs>
      <g mask={`url(#${id}-dots)`}>
        <rect width="160" height="162" fill="#ecebe8" />
        <rect width="160" height={rows * 6} fill={early ? "#16704d" : "#204d91"} />
        <rect width="10" height={round * 6} fill={stage === 2 ? "#b44215" : early ? "#16704d" : "#204d91"} />
      </g>
    </svg>
  </div>;
}

export function AsterArtwork() {
  return <ArtworkWindow name="Aster">
    <AnimatedArtwork label="One synthetic experiment comparing search budgets" steps={raceSteps} timeline={raceTimeline}>
      {(stage, frame) => <StudyFigure source="Synthetic run · seed 17"
        links={<>
          <OriginalFigure file="aster-full-budget.svg" label="Aster full-budget allocation diagram">Full</OriginalFigure>
          <OriginalFigure file="aster-replication-race.svg" label="Aster replication-race allocation diagram">Race</OriginalFigure>
        </>}
        title={["16 candidates × 27 trials", "Elimination after round 3", `${saved} evaluations saved`][stage]}>
        <div className="allocations">
          <Allocation early={false} round={raceTimeline[frame].round} stage={stage} />
          <Allocation early round={raceTimeline[frame].round} stage={stage} />
        </div>
        <div className="study-key">
          <span>Each mark is one evaluation</span>
          {stage === 2 ? <strong className="winner">■ Winner</strong> : <span>Round {raceTimeline[frame].round} / {budget}</span>}
        </div>
      </StudyFigure>}
    </AnimatedArtwork>
  </ArtworkWindow>;
}

const trafficSteps = [
  { label: "Traffic", caption: "The model predicts the share of approaching cars that will take each route." },
  { label: "Model", caption: "GC-INF uses traffic history and nearby intersections to forecast turns up to 45 minutes ahead." },
  { label: "Results", caption: "At 15 minutes, GC-INF reduced prediction error by 24% compared with STGCN." },
];
const trafficTimeline = [
  { stage: 0, at: 0, step: 0 },
  { stage: 1, at: 6000, step: 0 }, { stage: 1, at: 8000, step: 1 }, { stage: 1, at: 10000, step: 2 },
  { stage: 2, at: 12300, step: 0 }, { stage: 2, at: 14200, step: 1 }, { stage: 2, at: 16100, step: 2 },
  { stage: 2, at: 18000, step: 0 },
];

export function GcinfArtwork() {
  return <ArtworkWindow name="GC-INF">
    <AnimatedArtwork label="Turning shares and traffic forecast errors" steps={trafficSteps} timeline={trafficTimeline}>
      {(stage, frame, pause) => <StudyFigure
        title={["Turning ratios at an intersection", "GC-INF model architecture", "Turning-share forecast error"][stage]}
        source={["Intersection · example", "IEEE ITSC 2023", "SUMO simulation · IEEE 2023"][stage]}
        links={<OriginalFigure file="gcinf-model-architecture.png" label="GC-INF model architecture figure">Figure 5</OriginalFigure>}>
        {stage === 0 && <Intersection />}
        {stage === 1 && <TrafficModel step={trafficTimeline[frame].step} />}
        {stage === 2 && <ErrorPlot horizon={trafficTimeline[frame].step} pause={pause} />}
      </StudyFigure>}
    </AnimatedArtwork>
  </ArtworkWindow>;
}
