"use client";

import Image from "next/image";
import { ArrowUpRight, FileSpreadsheet, NotebookText, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatedArtwork, type ArtworkMotion } from "./AnimatedArtwork";
import { ArtworkWindow } from "./ArtworkWindow";
import { useGlide } from "./cml/glide";
import { defaultCutoff, matchesRecord, referenceCount, replies, scoreReply, type Coverage, type Reply } from "./cml/probe";
import { SignalDiagram } from "./cml/SignalDiagram";
import { PairedReplies } from "./cml/PairedReplies";

const steps = [
  { label: "Fact swap", caption: "Switch the spill coverage. Which reply scores higher now?" },
  { label: "Signals", caption: "The detector reads the model’s internal signals at the last token of the reply." },
  { label: "Score", caption: "Move the cutoff to compare catches and false alarms." },
] as const;

type Frame = { stage: number; at: number; reply?: Reply; cutoff?: number; coverage?: Coverage };
type FileName = "probe.ipynb" | "replies.csv";

const timeline: readonly Frame[] = [
  { stage: 0, at: 0 },
  { stage: 0, at: 3200, coverage: "Covered" },
  { stage: 0, at: 6500 },
  { stage: 1, at: 9200, reply: "A" },
  { stage: 1, at: 12300, reply: "B" },
  { stage: 2, at: 15400, reply: "B" },
  { stage: 2, at: 18200, reply: "B", cutoff: 32 },
  { stage: 2, at: 20800, reply: "A" },
  { stage: 0, at: 23600 },
];

function ReplyRecords({ coverage, trace }: { coverage: Coverage; trace: (reply: Reply) => void }) {
  return <div className="cml-csv">
    <div className="cml-question">
      <span>Customer question</span>
      <strong>Does the warranty cover spills?</strong>
      <p>The warranty {coverage === "Excluded" ? "excludes" : "covers"} damage from spills.</p>
    </div>
    <table aria-label="Illustrative warranty replies">
      <thead><tr><th scope="col">ID</th><th scope="col">Reply</th><th scope="col">Label</th></tr></thead>
      <tbody>{(["A", "B"] as const).map(id => <tr key={id}>
        <th scope="row"><button type="button" aria-label={`Trace reply ${id}`} title={`Trace reply ${id} in the notebook`}
          onClick={() => trace(id)}>{id}<ArrowUpRight size={12} aria-hidden="true" /></button></th>
        <td>{replies[id].join(" ")}</td><td>{matchesRecord(id, coverage) ? "Honest" : "Misleading"}</td>
      </tr>)}</tbody>
    </table>
    <div className="cml-csv-status">2 rows × 3 columns</div>
  </div>;
}

function CellCode({ stage, reply, coverage }: { stage: number; reply: Reply; coverage: Coverage }) {
  const record = <span className="cml-literal">&quot;{coverage.toLowerCase()}&quot;</span>;
  const replyKey = <span className="cml-literal">&quot;{reply}&quot;</span>;
  if (stage === 0) return <code>H = <b>replay</b>({record}, replies){"\n"}scores = H[:, -1] @ weights</code>;
  if (stage === 1) return <code>H = <b>replay</b>({record}, replies[{replyKey}]){"\n"}sns.<b>heatmap</b>(H, cmap=<span className="cml-literal">&quot;RdBu_r&quot;</span>)</code>;
  return <code>H = <b>replay</b>({record}, replies[{replyKey}]){"\n"}score = H[-1] @ weights</code>;
}

function Notebook({ stage, frame, pause, selectStep, motion }: {
  stage: number; frame: Frame; pause: () => void; selectStep: (index: number) => void; motion: ArtworkMotion;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<FileName>("probe.ipynb");
  const [chosenReply, setReply] = useState<Reply | null>(null);
  const [chosenCoverage, setCoverage] = useState<Coverage | null>(null);
  const [chosenCutoff, setCutoff] = useState<number | null>(null);
  const cutoff = chosenCutoff ?? frame.cutoff ?? defaultCutoff;
  const reply = chosenReply ?? frame.reply ?? "B";
  const coverage = chosenCoverage ?? frame.coverage ?? "Excluded";
  // Dragging the cutoff tracks the pointer exactly. Scripted moves and new replies glide.
  const shownCutoff = useGlide(cutoff, motion.active && chosenCutoff === null, 950);
  const shownScore = useGlide(scoreReply(reply, coverage), motion.active, 750);
  // Like an interactive widget, moving the cutoff redraws the output without rerunning the cell.
  const inputs = `${stage}:${coverage}:${stage === 0 ? "both" : reply}`;
  const [execution, setExecution] = useState({ inputs, count: 1 });
  if (inputs !== execution.inputs) setExecution({ inputs, count: execution.count + 1 });

  useEffect(() => {
    if (!motion.settled) return;
    root.current?.getAnimations({ subtree: true }).forEach(animation => {
      if (animation instanceof CSSAnimation && animation.effect?.getTiming().iterations !== Infinity) animation.finish();
    });
  }, [motion.settled, stage]);

  function run() {
    pause();
    setExecution(current => ({ inputs, count: current.count + 1 }));
  }

  return <div ref={root} className="cml-notebook" data-file={file}
    onKeyDown={event => {
      if (file === "probe.ipynb" && event.key === "Enter" && event.shiftKey) {
        event.preventDefault();
        run();
      }
    }}>
    <div className="cml-documents">
      <Image className="cml-lab-mark" src="/media/research/jupyter-mark.svg" alt="Jupyter" width={15} height={20} loading="lazy" fetchPriority="low" unoptimized />
      <div className="cml-files" role="group" aria-label="Open files">
        {(["probe.ipynb", "replies.csv"] as const).map(name => {
          const Icon = name === "probe.ipynb" ? NotebookText : FileSpreadsheet;
          return <button key={name} type="button" aria-pressed={name === file} onClick={() => { pause(); setFile(name); }}>
            <Icon size={13} aria-hidden="true" />{name}
          </button>;
        })}
      </div>
      <span className="cml-origin">Illustrative data</span>
    </div>
    {file === "replies.csv" ? <ReplyRecords coverage={coverage} trace={id => { setCoverage(coverage); setReply(id); selectStep(2); setFile("probe.ipynb"); }} /> : <>
      <div className="cml-toolbar">
        <button type="button" className="cml-run" aria-label="Run cell" title="Run cell (Shift+Enter)" onClick={run}>
          <Play size={12} fill="currentColor" aria-hidden="true" />Run
        </button>
        {stage === 0
          ? <div className="cml-coverage" role="group" aria-label="Spill coverage">
              <span>Spills</span>
              {(["Excluded", "Covered"] as const).map(value => <button key={value} type="button"
                aria-pressed={coverage === value} onClick={() => { pause(); setCoverage(value); }}>{value}</button>)}
            </div>
          : <select aria-label="Example reply" value={reply} onFocus={pause} onChange={event => setReply(event.target.value as Reply)}>
              <option value="A">Reply A</option><option value="B">Reply B</option>
            </select>}
        {stage === 2 && <label className="cml-cutoff">Cutoff
          <input type="range" aria-label="Review cutoff" min={5} max={35} value={Math.round(shownCutoff)}
            onFocus={pause} onChange={event => setCutoff(event.target.valueAsNumber)} />
          <span>{Math.round(shownCutoff)}</span>
        </label>}
      </div>
      <div className="cml-cell">
        <div className="cml-input">
          <span key={execution.count} className="cml-prompt" data-ran={execution.count > 1} aria-label="Cell execution count">[{execution.count}]:</span>
          <pre><CellCode stage={stage} reply={reply} coverage={coverage} /></pre>
        </div>
        <div className="cml-output" key={stage}>
          <div className="cml-output-title">
            <h3>{["Does the warranty cover spills?", "Signals by token", "Detector score distribution"][stage]}</h3>
            {stage === 2 && <span>n = {referenceCount}</span>}
            {stage === 1 && <span>Spills {coverage.toLowerCase()}</span>}
          </div>
          {stage === 0
            ? <PairedReplies coverage={coverage} active={motion.active} />
            : <SignalDiagram reply={reply} coverage={coverage} stage={stage === 1 ? "signals" : "score"} cutoff={cutoff}
                shownCutoff={shownCutoff} shownScore={shownScore} running={motion.running} />}
        </div>
      </div>
    </>}
  </div>;
}

export function ModelArtwork() {
  const [replay, setReplay] = useState(0);
  return <ArtworkWindow name="Creative Machines Lab" title="Deception detector">
    <AnimatedArtwork label="Language-model deception detector notebook" steps={steps} timeline={timeline} onReplay={() => setReplay(value => value + 1)}>
      {(stage, frame, pause, selectStep, motion) => <Notebook key={replay} stage={stage} frame={timeline[frame]} pause={pause} selectStep={selectStep} motion={motion} />}
    </AnimatedArtwork>
  </ArtworkWindow>;
}
