"use client";

import { memo, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { ArrowUp, ChevronDown } from "lucide-react";
import { ArrowUpRight } from "@/components/icons/Icons";
import { ProjectArtwork, type ArtworkKind } from "@/components/projects/ProjectArtwork";
import { RecordingGrid } from "@/components/projects/RecordingGrid";
import { galleryPreviews } from "@/data/gallery-previews";
import { featuredProjects, otherWork, studyLinks, type FeaturedProject } from "@/data/portfolio";
import { site } from "@/lib/site";

const categories = ["work", "research", "awards"] as const;
type Category = typeof categories[number];
const categoryLabels = { work: "Work", research: "Research", awards: "Awards" };
const researchArtwork: ArtworkKind[] = ["cml", "wasserstein", "aster", "gcinf"];
const awardArtwork: ArtworkKind[] = ["usaco", "speed", "cvrp"];
const researchProjects = otherWork.slice(0, researchArtwork.length);
const awardProjects = otherWork.slice(researchArtwork.length);
const categoryCounts = { work: featuredProjects.length, research: researchProjects.length, awards: awardProjects.length };

function prepareFigures(root: ParentNode | null) {
  root?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach(image => {
    image.fetchPriority = "low";
    image.loading = "eager";
    void image.decode().catch(() => {});
  });
}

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
          src="/images/awards/cwsf-gold-medal-v2.webp"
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

// Only the panel's visibility changes on navigation. Leave the entry trees
// and their local playback and inspection state alone.
const ProjectGrid = memo(function ProjectGrid({ category }: { category: Category }) {
  if (category === "work") return <RecordingGrid>
    {featuredProjects.map(project => <FeaturedEntry project={project} key={project.name} />)}
  </RecordingGrid>;
  return <div className="portfolio-grid">
    {category === "research" && researchProjects.map((item, index) => <ResearchEntry item={item} artwork={researchArtwork[index]} key={item.title} />)}
    {category === "awards" && awardProjects.map((item, index) => <AwardEntry item={item} artwork={awardArtwork[index]} key={item.title} />)}
  </div>;
});

function panelId(category: Category) {
  return category === "work" ? "portfolio-work" : category;
}

export function Projects() {
  const [category, setCategory] = useState<Category>("work");
  const sectionRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const navigationFrame = useRef(0);
  const activeIndex = categories.indexOf(category);

  useEffect(() => {
    // The atlas can finish decoding after window.load. Keep background figure
    // preparation behind the actual hero handoff, not just document loading.
    const brain = document.querySelector<HTMLElement>(".hero-binary-art");
    const observer = new MutationObserver(prepare);
    let idle: number | undefined;
    function prepare() {
      if (document.readyState !== "complete") return;
      if (brain && brain.dataset.ready !== "true" && brain.dataset.phase !== "complete") return;
      // Phones keep the embedded first frames until the visitor chooses a
      // tab. Warming every hidden figure here competes with the moving rain.
      if (window.matchMedia("(min-width: 721px)").matches) prepareFigures(sectionRef.current);
      // Keep layout off the initial render and out of the click handler.
      const warmPanels = () => sectionRef.current?.setAttribute("data-prepared", "");
      if (window.requestIdleCallback) idle = window.requestIdleCallback(warmPanels);
      else warmPanels();
      observer.disconnect();
      window.removeEventListener("load", prepare);
    }
    if (brain) observer.observe(brain, { attributes: true, attributeFilter: ["data-ready", "data-phase"] });
    window.addEventListener("load", prepare, { once: true });
    prepare();
    return () => {
      if (idle !== undefined) window.cancelIdleCallback(idle);
      observer.disconnect();
      window.removeEventListener("load", prepare);
    };
  }, []);

  useEffect(() => {
    function readLocation(event?: Event) {
      cancelAnimationFrame(navigationFrame.current);
      const hash = window.location.hash.slice(1);
      if (hash && !categories.includes(hash as Category)) return;
      setCategory((hash || "work") as Category);
      const saved = event && window.history.state?.galleryPosition;
      navigationFrame.current = requestAnimationFrame(() => {
        if (saved?.width === window.innerWidth) window.scrollTo({ top: saved.top, behavior: "instant" });
        else if (hash || saved) sectionRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
      });
    }
    readLocation();
    window.addEventListener("hashchange", readLocation);
    window.addEventListener("popstate", readLocation);
    return () => {
      cancelAnimationFrame(navigationFrame.current);
      window.removeEventListener("hashchange", readLocation);
      window.removeEventListener("popstate", readLocation);
    };
  }, []);

  function selectCategory(next: Category) {
    if (next !== category) {
      prepareCategory(next);
      setCategory(next);
      const state = window.history.state;
      const galleryPosition = { width: window.innerWidth, top: window.scrollY };
      window.history.replaceState({ ...state, galleryPosition }, "");
      window.history.pushState({ ...state, galleryPosition: undefined }, "", `#${next}`);
    }
    cancelAnimationFrame(navigationFrame.current);
    // The next keystroke can arrive before the new panel is painted.
    tabRefs.current[categories.indexOf(next)]?.focus({ preventScroll: true });
    navigationFrame.current = requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
    });
  }

  function prepareCategory(next: Category) {
    prepareFigures(document.getElementById(panelId(next)));
  }

  function handleKey(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % categories.length;
    else if (event.key === "ArrowLeft") next = (index + categories.length - 1) % categories.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = categories.length - 1;
    else return;
    event.preventDefault();
    selectCategory(categories[next]);
  }

  return (
    <section ref={sectionRef} className="portfolio-gallery" id="work" data-scroll-section data-scroll-label="WORK" aria-label="Work, research, and awards">
      <noscript><nav className="portfolio-fallback" aria-label="Portfolio categories"><a href="#work">Work</a><a href="#research">Research</a><a href="#awards">Awards</a></nav></noscript>
      <div className="portfolio-navigation">
        <nav className="portfolio-tabs" role="tablist" aria-label="Portfolio categories">
          <span className="portfolio-tab-pill" aria-hidden="true" style={{ transform: `translateX(calc(${activeIndex} * (100% + var(--tab-gap))))` }} />
          {categories.map((name, index) => (
            <a key={name} ref={element => { tabRefs.current[index] = element; }} href={`#${name}`} id={`gallery-tab-${name}`} role="tab"
              aria-selected={category === name} aria-controls={panelId(name)} tabIndex={category === name ? 0 : -1}
              aria-describedby={`gallery-count-${name}`}
              onPointerEnter={() => prepareCategory(name)} onFocus={() => prepareCategory(name)}
              onClick={event => { event.preventDefault(); selectCategory(name); }} onKeyDown={event => handleKey(event, index)}>
              {categoryLabels[name]}<span className="portfolio-tab-count" aria-hidden="true">{categoryCounts[name]}</span>
              <span id={`gallery-count-${name}`} hidden>{categoryCounts[name]} {name === "awards" ? "awards" : "projects"}</span>
            </a>
          ))}
        </nav>
      </div>
      {categories.map(name => (
        <div key={name} className="portfolio-panel" id={panelId(name)} role="tabpanel" aria-labelledby={`gallery-tab-${name}`} hidden={category !== name}>
          <ProjectGrid category={name} />
        </div>
      ))}
      <noscript>
        <style>{`.portfolio-navigation { display: none; } .portfolio-panel[hidden] { display: block !important; } .portfolio-panel + .portfolio-panel { margin-top: var(--section-space); }`}</style>
      </noscript>
    </section>
  );
}
