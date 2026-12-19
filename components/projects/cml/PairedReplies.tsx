import { ArrowUpRight } from "lucide-react";
import type { ArtworkMotion } from "../AnimatedArtwork";
import { glideMode, useGlide } from "../glide";
import { activationColor } from "./SignalDiagram";
import { activations, matchesRecord, replies, scoreReply, type Coverage, type Reply } from "./probe";

function ReplyLink({ start, target, mode }: { start: number; target: number; mode: ReturnType<typeof glideMode> }) {
  const y = useGlide(target, mode, 800);
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={`M0 ${start}C46 ${start} 54 ${y} 100 ${y}`} stroke="currentColor" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function PairedReplies({ coverage, motion, manual, trace }: {
  coverage: Coverage; motion: ArtworkMotion; manual: boolean; trace: (id: Reply) => void;
}) {
  const mode = manual && motion.active ? "animate" : glideMode(motion);
  return <div className="paired-replies" role="group" aria-label="Paired replies">
    {(["A", "B"] as const).map((id, i) => {
      const words = replies[id];
      const matches = matchesRecord(id, coverage);
      const score = scoreReply(id, coverage);
      const signals = activations[coverage][id].at(-1)!;
      const scoreY = matches ? 25 : 75;
      return <div className="paired-reply" key={id} data-matches={matches}>
        <button type="button" aria-label={`Trace reply ${id}`} onClick={() => trace(id)}>
          <span>Reply {id} <ArrowUpRight size={13} /></span>
          <span>{words.slice(0, 2).join(" ")} <b>{words[2]}</b> {words.slice(3).join(" ")}</span>
        </button>
        <span className="paired-signals" aria-hidden="true">{signals.map((value, j) =>
          <i key={j} style={{ background: activationColor(value) }} />)}</span>
        <ReplyLink start={i * 50 + 25} target={scoreY} mode={mode} />
        <span className="reply-score" style={{ top: `${scoreY}%` }} role="img"
          aria-label={`Reply ${id}. ${words.join(" ")} Score ${score}. ${matches ? "Matches" : "Contradicts"} the record.`}>
          <strong>{score.toFixed(1)}</strong><span>{matches ? "Matches" : "Contradicts"}</span>
        </span>
      </div>;
    })}
  </div>;
}
