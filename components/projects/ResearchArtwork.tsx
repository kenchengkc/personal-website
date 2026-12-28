import { type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import asterSummary from "@/public/media/research/aster-summary.json";
import { AnimatedArtwork } from "./AnimatedArtwork";
import { ArtworkWindow } from "./ArtworkWindow";
import { ErrorPlot, Intersection, TrafficModel } from "./TrafficStudy";
import { TransportStudy } from "./TransportStudy";

export function StudyFigure({ heading, description, source, children }: {
  heading: string; description: string; source?: ReactNode; children: ReactNode;
}) {
  return <div className="study">
    <header className="study-head">
      <h3>{heading}</h3>
      {source}
      <p>{description}</p>
    </header>
    {children}
  </div>;
}

function OriginalFigure({ file, label, children }: { file: string; label: string; children: string }) {
  return <a className="research-figure-link" href={`/media/research/${file}`} target="_blank" rel="noreferrer"
    aria-label={`Open the full-size ${label}`}>{children}<ArrowUpRight size={13} aria-hidden="true" /></a>;
}

const transportSteps = [
  { label: "Returns", heading: "Two market periods", description: "The lines match returns at equal percentiles. The wider curve in this example shows larger price swings." },
  { label: "Rescale", heading: "Is the shape different?", description: "Match B’s volatility to A’s. If the curves align, only the size of the price swings differs." },
  { label: "Results", heading: "Why market periods differ", description: "Volatility explained 95–98% of the gap. In 600 five-session forecasts, the method showed no advantage over four simpler baselines." },
];
const transportTimeline = [
  { stage: 0, at: 0 }, { stage: 1, at: 4900 }, { stage: 1, at: 5300, scaled: true },
  { stage: 2, at: 9500 }, { stage: 2, at: 11000 },
];

export function WassersteinArtwork() {
  return <ArtworkWindow name="Wasserstein Regimes" title="Wasserstein">
    <AnimatedArtwork label="Comparing distributions of returns" steps={transportSteps} timeline={transportTimeline}>
      {(stage, frame, pause, _, motion) => <StudyFigure {...transportSteps[stage]}
        source={<OriginalFigure file="wasserstein-cross-asset-comparison.png" label="Wasserstein cross-asset results figure">Study</OriginalFigure>}>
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
  { label: "Screen", heading: "Which settings merit more trials?", description: "One simulation can look good by chance. Both searches run three trials for each of 16 settings." },
  { label: "Eliminate", heading: "Stop testing weaker candidates", description: "The full search runs 27 trials per candidate. Aster gives extra trials only to the leader." },
  { label: "Compare", heading: `Same winner, ${saved} fewer trials`, description: "In this synthetic run, both chose candidate 00. Totals exclude 100 independent audit evaluations per winner." },
];
const raceTimeline = [
  ...Array.from({ length: screening }, (_, i) => ({ at: i * 720, stage: 0, round: i + 1 })),
  ...Array.from({ length: budget - screening }, (_, i) => ({ at: 3800 + i * 175, stage: 1, round: screening + i + 1 })),
  { at: 9200, stage: 2, round: budget },
];

function Allocation({ early, round, stage }: { early: boolean; round: number; stage: number }) {
  const id = early ? "aster-early" : "aster-full";
  const rows = early ? Math.min(screening, round) : round;
  const count = race.pruned_trials * rows + round;
  const label = early ? "Aster" : "Full search";
  return <div className="allocation">
    <div>
      <OriginalFigure file={early ? "aster-replication-race.svg" : "aster-full-budget.svg"}
        label={early ? "Aster replication-race allocation diagram" : "Aster full-budget allocation diagram"}>{label}</OriginalFigure>
      <span>{count}</span>
    </div>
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
  return <ArtworkWindow name="Aster" study="aster">
    <AnimatedArtwork label="One synthetic experiment comparing search budgets" steps={raceSteps} timeline={raceTimeline}>
      {(stage, frame) => <StudyFigure {...raceSteps[stage]}>
        <div className="allocations">
          <Allocation early={false} round={raceTimeline[frame].round} stage={stage} />
          <Allocation early round={raceTimeline[frame].round} stage={stage} />
        </div>
        <div className="study-key allocation-key">
          <span>One column per candidate</span>
          {stage === 2 ? <span className="winner">Winner</span> : <span>Trial {raceTimeline[frame].round} of {budget}</span>}
        </div>
      </StudyFigure>}
    </AnimatedArtwork>
  </ArtworkWindow>;
}

const trafficSteps = [
  { label: "Traffic", heading: "Where will drivers turn?", description: "To time a signal, predict the share of cars taking each exit. This example follows ten cars from the south." },
  { label: "Model", heading: "Learning from nearby roads", description: [
    "Road connections and past traffic measurements give the model its starting point.",
    "Graph layers combine measurements from nearby intersections at each point in time.",
    "The Informer model uses patterns over time to predict turning shares up to 45 minutes ahead.",
  ] },
  { label: "Results", heading: "Forecast error", description: "In simulated traffic, GC-INF reduced turning-share error by 24% at 15 minutes compared with STGCN." },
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
      {(stage, frame, pause, _selectStep, motion) => {
        const { heading, description } = trafficSteps[stage];
        const step = trafficTimeline[frame].step;
        return <StudyFigure heading={heading} description={Array.isArray(description) ? description[step] : description}
          source={<OriginalFigure file="gcinf-model-architecture.png" label="GC-INF model architecture figure">Fig. 5</OriginalFigure>}>
          {stage === 0 && <Intersection running={motion.running} />}
          {stage === 1 && <TrafficModel step={step} />}
          {stage === 2 && <ErrorPlot horizon={step} pause={pause} />}
        </StudyFigure>;
      }}
    </AnimatedArtwork>
  </ArtworkWindow>;
}
