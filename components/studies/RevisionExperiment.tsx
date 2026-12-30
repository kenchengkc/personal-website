"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import rows from "@/data/revision-queries.json";
import trials from "@/data/revision-trials.json";
import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import styles from "./revision.module.css";

const measures = ["Published", "Searchable"] as const;

function compare(key: "published" | "searchable") {
  const ranks = rows.map(row => row[key].map(hit => row.returned.includes(hit)));
  const hits = ranks.flat().filter(Boolean).length;
  return { ranks, hits, targets: ranks.flat().length };
}

const replay = { published: compare("published"), searchable: compare("searchable") };

function RankedList({ title, items, compare }: { title: string; items: string[]; compare?: string[] }) {
  return (
    <div className={styles.ranking}>
      <h3>{title}</h3>
      <ol>
        {items.map(hit => {
          const [path, version] = hit.split("@");
          const pending = compare && !compare.includes(hit);
          return (
            <li key={hit} data-pending={pending || undefined} title={path + " · " + version}>
              <code>{path.split(".").at(-1)}</code>
              {pending ? <strong>Pending</strong> : <small>{version}</small>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function RevisionExperiment() {
  const [hash, setHash] = useStudyHash();
  const [mode, id, budget] = hash.split("/");
  const step = trials.findIndex(t => String(t.budget) === budget);
  const choice = step < 0 ? trials.length - 1 : step;
  const ready = mode === "searchable";
  const index = Math.max(0, rows.findIndex(row => row.id === id));
  const row = rows[index];
  const key = ready ? "searchable" : "published";
  const { ranks, hits, targets } = replay[key];

  function inspect(next: number, searchable = ready, trial = choice) {
    const query = rows[(next + rows.length) % rows.length];
    const suffix = trial === trials.length - 1 ? "" : "/" + trials[trial].budget;
    setHash((searchable ? "searchable/" : "published/") + query.id + suffix);
  }

  return <>
    <section className={styles.replay} aria-label="Recorded Faiss replay">
      <div className={styles.controls}>
        <h2>Exact top-five matches</h2>
        <StudyToggle label="Reference collection" options={measures} selected={Number(ready)}
          onChange={choice => inspect(index, choice === 1)} />
      </div>
      <div className={styles.score} aria-live="polite">
        <strong>{hits} <span>/ {targets}</span></strong>
        <p>{ready
          ? "Only 416 APIs had embeddings. Faiss found every exact match in that smaller collection."
          : "Of 468 published APIs, 52 were waiting for embeddings. They account for all 35 missing hits."}</p>
      </div>
      <div className={styles.matrix} role="group" aria-label="Select a question">
        {ranks.map((matches, i) => (
          <button type="button" key={rows[i].id} aria-pressed={index === i} onClick={() => inspect(i)}
            aria-label={`Question ${i + 1}, ${matches.filter(Boolean).length} of 5 matches`}
            title={rows[i].text}>
            {matches.map((found, rank) => <span key={rank} data-match={found} />)}
          </button>
        ))}
      </div>
      <div className={styles.caption}>
        <span>Choose a column to inspect its five ranks.</span>
        <span><i />Found</span><span><i />Pending</span>
      </div>
    </section>
    <section className={styles.detail} aria-label="Inspect one question">
      <div className={styles.controls}>
        <div className={styles.pager}>
          <button type="button" onClick={() => inspect(index - 1)} aria-label="Previous question"><ChevronLeft size={18} /></button>
          <span>Question {index + 1} / {rows.length}</span>
          <button type="button" onClick={() => inspect(index + 1)} aria-label="Next question"><ChevronRight size={18} /></button>
        </div>
        <span>{ranks[index].filter(Boolean).length} of 5 matches</span>
      </div>
      <h2 aria-live="polite">{row.text}</h2>
      <div className={styles.lists}>
        <RankedList title={ready ? "Searchable top five" : "Published top five"} items={row[key]} compare={row.returned} />
        <RankedList title="Faiss returned" items={row.returned} />
      </div>
      <p>Numbers beside API names identify the revision. A match requires the same API and revision anywhere in the top five.</p>
    </section>
    <StudyFinding title="Would a deeper search help?">
      I tried probing one, two, four and then all eight partitions of a Faiss index.
      That raised matches from 114 to 150 on the searchable collection. Published matches
      rose from 84 to 115. To recover the remaining 35, the missing embeddings had to be computed.
      These counts measure agreement with exact search. They don’t measure answer quality.
    </StudyFinding>
    <RepairStudy choice={choice} onChange={trial => inspect(index, ready, trial)} />
  </>;
}

function RepairStudy({ choice, onChange }: { choice: number; onChange: (trial: number) => void }) {
  const run = trials[choice];
  const slots = 6 * replay.published.targets;
  return (
    <section className={styles.repairs} aria-label="Embedding repair simulation">
      <h2>Which embeddings should come first?</h2>
      <p>I simulated a backlog of every new or edited vector at each of six releases.
        I prioritized APIs by how often they appeared in the previous release’s exact top five.
        The advantage over random selection shrank when I excluded past questions about the same API module.</p>
      <div className={styles.controls}>
        <h3>Repairs per release</h3>
        <StudyToggle label="Repairs per release" options={trials.map(t => String(t.budget))} selected={choice} onChange={onChange} />
      </div>
      <table>
        <caption>Expected exact matches out of {slots}</caption>
        <thead><tr><th scope="col">History used</th><th scope="col">Hits</th><th scope="col">vs. random</th></tr></thead>
        <tbody aria-live="polite">
          {([
            ["None (random)", run.uniform],
            ["All 30 questions", run.recurring],
            ["Exclude the question", run.question],
            ["Exclude its module", run.module],
          ] as const).map(([label, value]) => {
            const delta = value - run.uniform;
            return <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value.toFixed(2)}</td>
              <td>{delta > 0 ? "+" : ""}{(100 * delta / slots).toFixed(2)} pp</td>
            </tr>;
          })}
        </tbody>
      </table>
      <p>Each holdout gets its own repair plan. I averaged over ties and random choices,
        so expected counts can be fractional. Differences are in percentage points (pp).
        Excluding a module removes one to eight questions from the history.
        The same 30 questions recur across releases. This small panel can’t predict gains on live traffic.</p>
    </section>
  );
}
