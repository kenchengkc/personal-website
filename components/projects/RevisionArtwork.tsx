import { useState } from "react";
import masks from "@/data/revision-masks.json";
import { ArtworkWindow } from "./ArtworkWindow";

// Each column is a real question. Only the study downloads the full ranked lists.
export function RevisionArtwork() {
  const [ready, setReady] = useState(false);
  const total = masks.join("").length;
  const matched = ready ? total : masks.join("").replaceAll("0", "").length;
  return (
    <ArtworkWindow name="Revision Index" title="Faiss" study="revision">
      <div className="revision-preview">
        <div className="revision-heading">scikit-learn 1.7.2 · 30 questions</div>
        <div className="revision-score" aria-live="polite">
          <strong>{matched}</strong> / {total} exact hits
        </div>
        <svg viewBox="0 0 299 49" width="100%" role="img"
          aria-label={ready ? "All 30 questions have five exact matches" : "19 of 30 questions are missing at least one published result"}>
          {["1", "0"].map(value => (
            <path key={value} fill={value === "1" || ready ? "#6cdebe" : "#ffb677"}
              d={masks.map((mask, x) => [...mask].map((bit, y) =>
                bit === value ? "M" + x * 10 + " " + y * 10 + "h8v8h-8Z" : "").join("")).join("")} />
          ))}
        </svg>
        <p>{ready ? "All five hits found for every question." : "35 hits were waiting for embeddings."}</p>
        <div role="group" aria-label="Compare Faiss with">
          <button type="button" aria-pressed={!ready} onClick={() => setReady(false)}>Published</button>
          <button type="button" aria-pressed={ready} onClick={() => setReady(true)}>Searchable</button>
        </div>
      </div>
    </ArtworkWindow>
  );
}
