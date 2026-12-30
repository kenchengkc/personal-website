"use client";

import { mediaUrl } from "@/lib/media";
import { memo } from "react";
import Image from "next/image";
import { galleryPreviews } from "@/data/gallery-previews";
import { RevisionArtwork } from "./RevisionArtwork";
import { AmazonArtwork } from "./AmazonArtwork";
import { ModelArtwork } from "./ModelArtwork";
import { AsterArtwork, GcinfArtwork, WassersteinArtwork } from "./ResearchArtwork";
import { MlflowArtwork } from "./MlflowArtwork";
import { SpeedArtwork } from "./SpeedArtwork";
import { ProductFlowArtwork } from "./ProductFlowArtwork";
import { ProductBrowserPreview } from "./ProductBrowserPreview";
import { CvrpArtwork } from "./CvrpArtwork";

export type ArtworkKind =
  | "amazon" | "revision-index" | "quantiv" | "fdre" | "mlflow" | "embers"
  | "cml" | "wasserstein" | "aster" | "gcinf"
  | "usaco" | "speed" | "cvrp";

function UsacoArtwork() {
  return (
    <>
      <div className="usaco-brand">
        <Image className="artwork-usaco-logo" src="/images/usaco/usaco-logo.png" alt="USA Computing Olympiad"
          placeholder={galleryPreviews.usaco} width={900} height={130} sizes="(max-width: 700px) 75vw, 300px" />
      </div>
      <p className="usaco-score"><strong>1000</strong><span> / 1000</span><small>Gold division score</small></p>
      <Image className="usaco-platinum-tree" src={mediaUrl("/images/awards/usaco-platinum-tree.webp")} alt="Custom platinum rendering of the USACO binary-tree motif"
        placeholder={galleryPreviews.tree} width={640} height={461} loading="lazy" fetchPriority="low" unoptimized />
    </>
  );
}

export const ProjectArtwork = memo(function ProjectArtwork({ kind }: { kind: ArtworkKind }) {
  // Keep each first frame in the document. Deferring these small components
  // behind Suspense exposes an empty panel when a category is first selected.
  function content() {
    switch (kind) {
      case "revision-index": return <RevisionArtwork />;
      case "amazon": return <AmazonArtwork />;
      case "quantiv": case "fdre": return <ProductBrowserPreview kind={kind} />;
      case "mlflow": return <MlflowArtwork />;
      case "embers": return <ProductFlowArtwork kind={kind} />;
      case "cml": return <ModelArtwork />;
      case "wasserstein": return <WassersteinArtwork />;
      case "aster": return <AsterArtwork />;
      case "gcinf": return <GcinfArtwork />;
      case "usaco": return <UsacoArtwork />;
      case "speed": return <SpeedArtwork />;
      case "cvrp": return <CvrpArtwork />;
    }
  }

  return (
    <div className={`project-artwork artwork-${kind}`} data-artwork={kind}>
      <div className="artwork-content">{content()}</div>
    </div>
  );
});
