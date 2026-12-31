import { useEffect, useRef, useState } from "react";
import { Clock3, Pause, Play, RotateCcw, Search } from "lucide-react";
import preview from "@/data/revision-preview.json";
import { ArtworkWindow } from "./ArtworkWindow";
import { useArtworkInView, usePageVisible, useReducedMotion } from "./playback-preferences";

const { published, returned, questions, publishedHits } = preview;
const total = questions * returned.length;
type RankingMode = "published" | "searchable";

const arrivalMs = (index: number) => 1100 + index * 400;

function Ranking({ hits, compare, label }: { hits: string[]; compare: string[]; label: string }) {
  return <ol aria-label={label}>
    {hits.map((hit, index) => {
      const name = hit.split("@")[0].split(".").at(-1);
      return <li key={hit} title={hit} data-unmatched={!compare.includes(hit) || undefined}
        style={{ animationDelay: `${arrivalMs(index)}ms` }}>
        <span>{name}</span>
        <b aria-hidden="true">{index + 1}</b>
      </li>;
    })}
  </ol>;
}

function RankPaths({ reference }: { reference: string[] }) {
  return <div className="revision-paths" aria-hidden="true">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {returned.map((hit, index) => {
        const rank = reference.indexOf(hit);
        const from = rank * 20 + 10;
        const to = index * 20 + 10;
        // The extra result enters from below the published top five.
        return <path key={hit} pathLength="1" style={{ animationDelay: `${arrivalMs(index) - 700}ms` }}
          className={rank < 0 ? "revision-extra" : undefined}
          d={rank < 0 ? "M48 102 C48 90 74 90 100 90" : `M0 ${from} C48 ${from} 52 ${to} 100 ${to}`} />;
      })}
    </svg>
    {reference === published && <span><Clock3 /></span>}
  </div>;
}

export function RevisionArtwork() {
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const inView = useArtworkInView(root, .4);
  const visible = usePageVisible();
  const reduced = useReducedMotion();
  const [selection, setSelection] = useState<RankingMode>();
  const [paused, setPaused] = useState(false);
  const [replay, setReplay] = useState(0);
  const active = inView && visible;
  const cycling = active && !reduced && !paused;
  const Control = paused ? Play : Pause;
  const controlLabel = paused ? "Resume automatic comparison" : "Pause automatic comparison";
  // The recorded Faiss run matched the searchable ranking exactly. Only the
  // reference on the left changes, never the results on the right.
  const searchable = selection === "searchable";
  const reference = searchable ? returned : published;
  const heading = searchable ? "Searchable top 5" : "Published top 5";
  const matches = reference.filter(hit => returned.includes(hit)).length;
  const countdown = !reduced && <span key={replay} ref={progress} className="animated-artwork-step-progress" aria-hidden="true" />;

  useEffect(() => {
    elapsed.current = 0;
  }, [searchable, replay]);

  useEffect(() => {
    const bar = progress.current;
    if (!cycling || !bar) return;
    const duration = 5000;
    const start = performance.now() - elapsed.current;
    const fill = bar.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { duration, fill: "both" });
    fill.currentTime = elapsed.current;
    const timer = window.setTimeout(() => setSelection(searchable ? "published" : "searchable"), duration - elapsed.current);
    return () => {
      window.clearTimeout(timer);
      elapsed.current = Math.min(duration, performance.now() - start);
      bar.style.transform = `scaleX(${elapsed.current / duration})`;
      fill.cancel();
    };
  }, [cycling, searchable, replay]);

  function select(mode: RankingMode) {
    setPaused(true);
    if (mode !== (selection ?? "published")) setSelection(mode);
  }

  return (
    <ArtworkWindow name="Revision Index" title="scikit-learn 1.7.2" study="revision">
      <div className="revision-preview" ref={root} data-playing={reduced ? undefined : active}>
        <div className="revision-query">
          <Search aria-hidden="true" />
          How do I cross-validate a time series?
          {!reduced && <button type="button" aria-label="Replay ranking" title="Replay ranking" onClick={() => setReplay(replay + 1)}>
            <RotateCcw />
          </button>}
        </div>
        <div className="revision-headings" aria-hidden="true">
          <span>{heading}</span><span>Faiss returned</span>
        </div>
        <figure className="revision-ranks" data-selection={selection} key={replay}
          aria-label={searchable
            ? "Faiss returned the five searchable results in order."
            : "Without TimeSeriesSplit, four results moved up one rank and BaseCrossValidator entered in fifth place."}>
          <Ranking hits={reference} compare={returned} label={heading} />
          <RankPaths reference={reference} />
          <Ranking hits={returned} compare={reference} label="Faiss returned" />
        </figure>
        <div className="revision-result" aria-live={cycling ? "off" : "polite"}>
          <strong>{matches}/{reference.length} matches</strong>
          {searchable ? "Only 416 of 468 APIs were searchable." : "TimeSeriesSplit’s embedding was late."}
        </div>
        <div className="revision-tools">
          <div role="group" aria-label="Compare Faiss with">
            <button type="button" aria-pressed={!searchable} onClick={() => select("published")}>Published{!searchable && countdown}</button>
            <button type="button" aria-pressed={searchable} onClick={() => select("searchable")}>Searchable{searchable && countdown}</button>
            {!reduced && <button type="button" className="revision-auto" aria-label={controlLabel} title={controlLabel}
              onClick={() => setPaused(!paused)}>
              <Control aria-hidden="true" />
            </button>}
          </div>
          <div className="revision-score" aria-live={cycling ? "off" : "polite"}>
            <strong>{searchable ? total : publishedHits} / {total}</strong>
            across {questions} searches
          </div>
        </div>
      </div>
    </ArtworkWindow>
  );
}
