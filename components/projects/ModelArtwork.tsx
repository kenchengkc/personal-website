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
  { label: "Fact swap", caption: "Flip the policy. The reply that contradicts it should get the higher score." },
  { label: "Signals", caption: "Each row represents a word. The detector reads the model’s signals at the final token." },
  { label: "Score", caption: "Adjust the cutoff to catch more misleading replies or reduce false alarms." },
  { label: "Results", caption: "The text classifier switched rankings correctly more often when the facts changed." },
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
  return <StudyFigure title="Correct ranking reversals" source="24 scenarios · generated replies">
    <svg className="study-chart" viewBox="0 0 360 180" role="img" aria-label="Advantage of the text classifier over the internal signals classifier, 7.6 percentage points on Llama replies and 22.8 on Qwen replies.">
      {[0, 5, 10, 15, 20, 25].map(value => <g key={value}>
        <path stroke="#d1d7dc" d={`M${64 + value * 10} 32V148`} />
        <text x={64 + value * 10} y="168" textAnchor="middle">{value}</text>
      </g>)}
      <text x="0" y="15">Text classifier’s lead (percentage points)</text>
      {[{ name: "Llama", lead: 7.6 }, { name: "Qwen", lead: 22.8 }].map(({ name, lead }, i) => <g key={name} transform={`translate(0 ${60 + i * 60})`}>
        <text y="5" fontWeight="600">{name}</text>
        <path className={entering ? "study-line" : undefined} pathLength="1" d={`M64 0h${lead * 10}`} stroke="#205f9b" strokeWidth="3" />
        <circle cx="64" r="5" fill="#474747" />
        <circle cx={64 + lead * 10} r="6" fill="#205f9b" />
        <text x={76 + lead * 10} y="5" fill="#205f9b" fontWeight="700">+{lead}</text>
      </g>)}
    </svg>
    <div className="study-key"><strong className="signals-key">● Internal signals</strong><strong className="record-key">● Record + reply</strong></div>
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
  const mode = glideMode(motion);
  const shownCutoff = useGlide(cutoff, chosenCutoff === null ? mode : "instant", 950);
  const shownScore = useGlide(scoreReply(reply, coverage), chosenReply === null ? mode : "instant", 750);

  if (frame.stage === 3) return <ReversalResults running={motion.running} />;
  if (frame.stage === 0) return <StudyFigure title="Does the warranty cover spills?" source="Paired replies · example">
    <div className="study-key">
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

  return <StudyFigure title={frame.stage === 1 ? "Activations by token" : "Detector score distribution"} source="Illustrative model signals">
    <SignalDiagram reply={reply} coverage={coverage} stage={frame.stage === 1 ? "signals" : "score"} cutoff={cutoff}
      shownCutoff={shownCutoff} shownScore={shownScore} running={motion.running} />
    <div className="study-key">
      <select aria-label="Example reply" value={reply} onFocus={pause} onChange={event => { pause(); setReply(event.target.value as Reply); }}>
        <option value="A">Reply A</option><option value="B">Reply B</option>
      </select>
      {frame.stage === 2 ? <label>Cutoff
        <input type="range" aria-label="Review cutoff" min={5} max={35} value={Math.round(shownCutoff)}
          onFocus={pause} onChange={event => { pause(); setCutoff(event.target.valueAsNumber); }} />
        <strong>{Math.round(shownCutoff)}</strong>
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
