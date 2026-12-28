"use client";

import { mediaUrl } from "@/lib/media";
import { useEffect } from "react";
import Image from "next/image";
import { ArrowUp, ChevronDown } from "lucide-react";
import { ArrowUpRight } from "@/components/icons/Icons";
import { ProjectArtwork, type ArtworkKind } from "@/components/projects/ProjectArtwork";
import { RecordingGrid } from "@/components/projects/RecordingGrid";
import { galleryPreviews } from "@/data/gallery-previews";
import { featuredProjects, otherWork, studyLinks, type FeaturedProject } from "@/data/portfolio";
import { site } from "@/lib/site";

import type { Category } from "@/components/sections/Projects";

const researchArtwork: ArtworkKind[] = ["cml", "wasserstein", "aster", "gcinf"];
const awardArtwork: ArtworkKind[] = ["usaco", "speed", "cvrp"];
const researchProjects = otherWork.slice(0, researchArtwork.length);
const awardProjects = otherWork.slice(researchArtwork.length);

// The role and date live in the summary so they stay under the title when an
// entry is open, instead of dropping below the whole description.
function FeaturedEntry({ project }: { project: FeaturedProject }) {
  const { action } = project;
  return (
    <article className="portfolio-entry" data-project={project.demo}>
      <ProjectArtwork kind={project.demo} />
      <details className="portfolio-details">
        <summary>
          <h3>{project.demo === "amazon" ? (
            <Image className="portfolio-company-logo" src="/images/amazon/amazon-logo.svg" alt={project.name} width={96} height={32} />
          ) : project.name}</h3>
          <span className="portfolio-more" aria-hidden="true" />
          <span className="portfolio-meta">{project.eyebrow}</span>
          <span className="portfolio-meta portfolio-date">{project.date}</span>
        </summary>
        <div className="portfolio-description">
          <p className="portfolio-lead">{project.summary}</p>
          <ul className="portfolio-metrics" aria-label={`${project.name} metrics`}>
            {project.metrics.map(metric => <li key={metric.label}><strong>{metric.value}</strong> <span>{metric.label}</span></li>)}
          </ul>
          <p>{project.highlight}</p>
          <div className="portfolio-links">
            {action.href.startsWith("#") ? (
              <a href={action.href}>{action.label}<ArrowUp size={14} aria-hidden /></a>
            ) : (
              <a href={action.href} target="_blank" rel="noopener noreferrer">{action.label}<ArrowUpRight /></a>
            )}
            <details className="portfolio-method">
              <summary>{project.detailsLabel}<ChevronDown size={14} aria-hidden /></summary>
              <div className="portfolio-notes">
                {project.details.map(detail => <p key={detail}>{detail}</p>)}
                <p className="portfolio-stack"><span>Stack</span> {project.stack}</p>
                {project.sources && (
                  <div className="portfolio-sources">
                    {project.sources.map(({ href, label }) => (
                      <a key={href} href={href} target="_blank" rel="noopener noreferrer">{label}</a>
                    ))}
                  </div>
                )}
              </div>
            </details>
          </div>
        </div>
      </details>
    </article>
  );
}

function ResearchEntry({ item, artwork }: { item: typeof otherWork[number]; artwork: ArtworkKind }) {
  return (
    <article className="portfolio-entry" data-project={artwork}>
      <ProjectArtwork kind={artwork} />
      <details className="portfolio-details">
        <summary>
          <h3>{item.title}</h3>
          <span className="portfolio-more" aria-hidden="true" />
          {item.meta && <span className="portfolio-meta">{item.meta}</span>}
          {item.date && <span className="portfolio-meta portfolio-date">{item.date}</span>}
        </summary>
        <div className="portfolio-description">
          <p>{item.detail}</p>
          {item.href && (
            <div className="portfolio-links">
              {artwork === "aster" && (
                <a href={studyLinks.aster.href} target="_blank" rel="noopener noreferrer">{studyLinks.aster.label}<ArrowUpRight /></a>
              )}
              <a href={item.href} target="_blank" rel="noopener noreferrer">{artwork === "gcinf" ? "Read the paper" : "Explore the project"}<ArrowUpRight /></a>
            </div>
          )}
        </div>
      </details>
    </article>
  );
}

function AwardEntry({ item, artwork }: { item: typeof otherWork[number]; artwork: ArtworkKind }) {
  const award = item.award;
  if (!award) return null;
  const href = item.href || (artwork === "speed" ? site.links.f1cfd : undefined);
  return (
    <article className="portfolio-entry award-entry" data-project={artwork}>
      <header className="award-heading">
        <div className="award-heading-copy">
          <div className="award-label-row">
            <p className="award-distinction">{award.highlight || award.distinction}</p>
            <time className="award-year" dateTime={award.year}>{award.year}</time>
          </div>
          <h3 className="award-project-title">{item.title}</h3>
          {artwork !== "usaco" && <p className="award-organization">{award.organization}</p>}
          {item.meta && <p className="award-subject">{item.meta}</p>}
        </div>
        {artwork === "speed" && <Image
          className="award-medal"
          src={mediaUrl("/images/awards/cwsf-gold-medal-v2.webp")}
          placeholder={galleryPreviews.medal}
          alt="Recreated gold Au science fair medal with a purple ribbon"
          width={375} height={600} sizes="52px" loading="lazy" unoptimized
        />}
      </header>
      <ProjectArtwork kind={artwork} />
      <details className="portfolio-details">
        <summary aria-label={`Details about ${item.title}`}><span>View details</span><span className="portfolio-more" aria-hidden="true" /></summary>
        <div className="portfolio-description">
          <p>{item.detail}</p>
          {href && <div className="portfolio-links"><a href={href} target="_blank" rel="noopener noreferrer">{artwork === "speed" ? "Read the paper" : "Explore the project"}<ArrowUpRight /></a></div>}
        </div>
      </details>
    </article>
  );
}

export default function ProjectGrid({ category, onReady }: { category: Category; onReady: (category: Category) => void }) {
  useEffect(() => onReady(category), [category, onReady]);
  if (category === "work") return <RecordingGrid>
    {featuredProjects.map(project => <FeaturedEntry project={project} key={project.name} />)}
  </RecordingGrid>;
  return <div className="portfolio-grid">
    {category === "research" && researchProjects.map((item, index) => <ResearchEntry item={item} artwork={researchArtwork[index]} key={item.title} />)}
    {category === "awards" && awardProjects.map((item, index) => <AwardEntry item={item} artwork={awardArtwork[index]} key={item.title} />)}
  </div>;
}
