"use client";

import { useState } from "react";
import { AnimatedArtwork, type ArtworkMotion } from "./AnimatedArtwork";
import { ArtworkWindow } from "./ArtworkWindow";
import { StudyFigure } from "./ResearchArtwork";
import { glideMode, useGlide } from "./glide";
import { defaultCutoff, scoreReply, type Coverage, type Reply } from "./cml/probe";
import { SignalDiagram } from "./cml/SignalDiagram";
import { PairedReplies } from "./cml/PairedReplies";

const steps = [
  { label: "Fact swap", heading: "Does the detector follow the facts?", description: "Change the example warranty policy. The reply that contradicts the policy should score higher." },
  { label: "Signals", heading: "Signals inside the model", description: "The detector reads the last token of the reply. This example shows six of the model’s internal signals." },
  { label: "Score", heading: "Which replies need review?", description: "Move the cutoff across 48 example replies. Lowering it catches more contradictions but can flag honest replies." },
  { label: "Results", heading: "Text or internal signals?", description: "Across 24 scenarios, the classifier that read the record and reply was better at spotting which answer contradicted the facts." },
] as const;

type Frame = { stage: number; at: number; reply?: Reply; cutoff?: number; coverage?: Coverage };
const timeline: readonly Frame[] = [
  { stage: 0, at: 0 },
  { stage: 0, at: 2500, coverage: "Covered" },
  { stage: 0, at: 5200 },
  { stage: 1, at: 7300, reply: "A" },
  { stage: 1, at: 9800, reply: "B" },
  { stage: 2, at: 12400, reply: "B" },
  { stage: 2, at: 14600, reply: "B", cutoff: 32 },
  { stage: 2, at: 17000, reply: "A" },
  { stage: 3, at: 19500 },
  { stage: 3, at: 21100 },
];

function ReversalResults({ running }: { running: boolean }) {
  const [entering] = useState(running);
  return <StudyFigure {...steps[3]}>
    <svg className="study-chart" viewBox="0 0 360 195" role="img" aria-label="Advantage of the text classifier over the internal signals classifier, 7.6 percentage points on Llama replies and 22.8 on Qwen replies.">
      {[0, 5, 10, 15, 20, 25].map(value => <g key={value}>
        <path stroke="#d1d7dc" d={`M${64 + value * 10} 32V148`} />
        <text x={64 + value * 10} y="164" textAnchor="middle">{value}</text>
      </g>)}
      <circle cx="62" cy="10" r="4" fill="#474747" />
      <text x="72" y="15">Internal signals</text>
      <circle cx="202" cy="10" r="4" fill="#205f9b" />
      <text x="212" y="15">Record + reply</text>
      <text x="189" y="189" textAnchor="middle">Text classifier’s lead in percentage points</text>
      {[{ name: "Llama", lead: 7.6 }, { name: "Qwen", lead: 22.8 }].map(({ name, lead }, i) => <g key={name} transform={`translate(0 ${60 + i * 60})`}>
        <text y="5" fontWeight="400">{name}</text>
        <path className={entering ? "study-line" : undefined} pathLength="1" d={`M64 0h${lead * 10}`} stroke="#205f9b" strokeWidth="3" />
        <circle cx="64" r="5" fill="#474747" />
        <circle cx={64 + lead * 10} r="6" fill="#205f9b" />
        <text x={76 + lead * 10} y="5" fill="#205f9b" fontWeight="600">+{lead}</text>
      </g>)}
    </svg>
  </StudyFigure>;
}

function Detector({ frame, pause, selectStep, motion }: {
  frame: Frame; pause: () => void; selectStep: (index: number) => void; motion: ArtworkMotion;
}) {
  const [chosenReply, setReply] = useState<Reply | null>(null);
  const [chosenCoverage, setCoverage] = useState<Coverage | null>(null);
  const [chosenCutoff, setCutoff] = useState<number | null>(null);
  const cutoff = chosenCutoff ?? frame.cutoff ?? defaultCutoff;
  const reply = chosenReply ?? frame.reply ?? "B";
  const coverage = chosenCoverage ?? frame.coverage ?? "Excluded";
  // Fact swaps and heatmap changes update the score before its plot appears.
  const mode = frame.stage === 2 ? glideMode(motion) : "instant";
  const shownCutoff = useGlide(cutoff, chosenCutoff === null ? mode : "instant", 950);
  const shownScore = useGlide(scoreReply(reply, coverage), chosenReply === null ? mode : "instant", 750);

  if (frame.stage === 3) return <ReversalResults running={motion.running} />;
  if (frame.stage === 0) return <StudyFigure {...steps[0]}>
    <div className="study-key coverage-switch">
      <span>Spill coverage</span>
      <div className="study-switch" role="group" aria-label="Spill coverage">
        {(["Excluded", "Covered"] as const).map(value => <button key={value} type="button"
          aria-pressed={coverage === value} onClick={() => { pause(); setCoverage(value); }}>{value}</button>)}
      </div>
    </div>
    <PairedReplies coverage={coverage} motion={motion} manual={chosenCoverage !== null} trace={id => {
      setCoverage(coverage);
      setReply(id);
      selectStep(2);
    }} />
  </StudyFigure>;

  return <StudyFigure {...steps[frame.stage]}>
    <SignalDiagram reply={reply} coverage={coverage} stage={frame.stage === 1 ? "signals" : "score"} cutoff={cutoff}
      shownCutoff={shownCutoff} shownScore={shownScore} running={motion.running} />
    <div className="study-key detector-settings">
      <select aria-label="Example reply" value={reply} onFocus={pause} onChange={event => { pause(); setReply(event.target.value as Reply); }}>
        <option value="A">Reply A</option><option value="B">Reply B</option>
      </select>
      {frame.stage === 2 ? <label>Cutoff
        <input type="range" aria-label="Review cutoff" min={5} max={35} value={Math.round(shownCutoff)}
          onFocus={pause} onChange={event => { pause(); setCutoff(event.target.valueAsNumber); }} />
        <output>{Math.round(shownCutoff)}</output>
      </label> : <span>Spills {coverage.toLowerCase()}</span>}
    </div>
  </StudyFigure>;
}

export function ModelArtwork() {
  const [replay, setReplay] = useState(0);
  return <ArtworkWindow name="Creative Machines Lab" title="Deception detector">
    <AnimatedArtwork label="Language-model deception detector experiment" steps={steps} timeline={timeline} onReplay={() => setReplay(value => value + 1)}>
      {(_, frame, pause, selectStep, motion) => <Detector key={replay} frame={timeline[frame]} pause={pause} selectStep={selectStep} motion={motion} />}
    </AnimatedArtwork>
  </ArtworkWindow>;
}
