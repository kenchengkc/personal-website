import { Check, X } from "lucide-react";
import { useGlide } from "./glide";
import { matchesRecord, replies, scoreReply, type Coverage, type Reply } from "./probe";
import styles from "./paired-replies.module.css";

function ReplyScore({ reply, coverage, active }: { reply: Reply; coverage: Coverage; active: boolean }) {
  const matches = matchesRecord(reply, coverage);
  const score = scoreReply(reply, coverage);
  const shown = useGlide(score, active, 780);
  const Icon = matches ? Check : X;
  const verdict = matches ? "Matches" : "Contradicts";
  const words = replies[reply];
  return <div className={styles.row} data-matches={matches} role="img"
    aria-label={`Reply ${reply}. ${words.join(" ")} Score ${score}. ${verdict} the record.`}>
    <div className={styles.reply}>
      <strong>{reply}</strong>
      <span>{words.slice(0, 2).join(" ")} <b>{words[2]}</b> {words.slice(3).join(" ")}</span>
    </div>
    <div className={styles.reading}>
      <div className={styles.plot}>
        <span className={styles.dot} style={{ left: `${shown / 40 * 100}%` }}>{shown.toFixed(1)}</span>
      </div>
      <span className={styles.verdict}><Icon size={14} strokeWidth={2.5} />{verdict}</span>
    </div>
  </div>;
}

export function PairedReplies({ coverage, active }: { coverage: Coverage; active: boolean }) {
  return <div className={styles.pair} role="group" aria-label="Paired replies">
    <ReplyScore reply="A" coverage={coverage} active={active} />
    <ReplyScore reply="B" coverage={coverage} active={active} />
    <div className={styles.axis} aria-hidden="true">
      <span>0</span><span>Misleading score</span><span>40</span>
    </div>
  </div>;
}
