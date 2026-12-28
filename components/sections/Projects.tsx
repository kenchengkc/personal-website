"use client";

import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { featuredProjects, otherWork } from "@/data/portfolio";
// Keep the illustrated first frames styled before their controls hydrate.
import "@/components/projects/amazon/configuration-diff.css";
import "@/components/projects/amazon/configuration-routes.module.css";
import "@/components/projects/mlflow-scan.module.css";

const categories = ["work", "research", "awards"] as const;
export type Category = typeof categories[number];
const categoryLabels = { work: "Work", research: "Research", awards: "Awards" };
const categoryCounts = {
  work: featuredProjects.length,
  research: otherWork.filter(item => !item.award).length,
  awards: otherWork.filter(item => item.award).length,
};

// Share one download, but hydrate only the categories the visitor reaches.
function deferredPanel() {
  let prepare!: () => void;
  const ready = new Promise<void>(resolve => { prepare = resolve; });
  return { ready, prepare };
}

type GridProps = { category: Category; onReady: (category: Category) => void };

// Render the first frame inline on the server. Only the nested root hydrates
// this subtree, so the outer page never needs to load the interactive grid.
const ServerGrid = typeof window === "undefined"
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Removed from the browser build.
  ? (require("@/components/projects/ProjectGrid") as typeof import("@/components/projects/ProjectGrid")).default
  : null;

const ProjectGrid = memo(function ProjectGrid({ category, onReady, ready }: GridProps & { ready: Promise<void> }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = host.current!;
    let root: Root | undefined;
    let disposed = false;
    async function activate() {
      // A client-side return from a study may have no markup to hydrate.
      if (container.hasChildNodes()) await ready;
      if (disposed) return;
      const { default: Grid } = await import("@/components/projects/ProjectGrid");
      if (disposed) return;
      const content = <Grid category={category} onReady={onReady} />;
      const options = { identifierPrefix: category };
      if (container.hasChildNodes()) root = hydrateRoot(container, content, options);
      else {
        root = createRoot(container, options);
        root.render(content);
      }
    }
    void activate();
    return () => {
      disposed = true;
      // Let the outer root finish its unmount before removing nested roots.
      if (root) queueMicrotask(() => root?.unmount());
    };
  }, [category, onReady, ready]);

  if (ServerGrid) return <div><ServerGrid category={category} onReady={onReady} /></div>;
  // Keep the server's original nodes, including opened details and form values.
  return <div ref={host} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />;
});

function panelId(category: Category) {
  return category === "work" ? "portfolio-work" : category;
}

export function Projects() {
  const [category, setCategory] = useState<Category>("work");
  const [panels] = useState(() => ({ work: deferredPanel(), research: deferredPanel(), awards: deferredPanel() }));
  const sectionRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const pendingButton = useRef<HTMLButtonElement | null>(null);
  const navigationFrame = useRef(0);
  const activeIndex = categories.indexOf(category);

  const onReady = useCallback((name: Category) => {
    const panel = document.getElementById(panelId(name))!;
    panel.dataset.interactive = "";
    // Start the selected images on intent, retaining embedded previews until decode.
    panel.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach(image => {
      image.fetchPriority = "low";
      image.loading = "eager";
      void image.decode().catch(() => {});
    });
    const button = pendingButton.current;
    if (!button || !panel.contains(button)) return;
    pendingButton.current = null;
    if (!panel.hidden) button.click();
  }, []);

  useEffect(() => {
    const section = sectionRef.current!;
    const panel = section.querySelector("#portfolio-work")!;
    // A tall desktop can show the first row on arrival. Sharpen its previews
    // after the initial page load, or immediately if the visitor gets there.
    const prepareWork = panels.work.prepare;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (window.scrollY > 0 || document.readyState === "complete") return prepareWork();
      window.addEventListener("load", prepareWork, { once: true });
      window.addEventListener("scroll", prepareWork, { once: true, passive: true });
    });
    observer.observe(panel);
    section.dataset.prepared = "";
    // A tap can beat the chunk on a slow connection. Capture before React's
    // document listener, leaving native links and details fully functional.
    function rememberTap(event: MouseEvent) {
      if (!(event.target instanceof Element) || !section.contains(event.target)) return;
      const button = event.target.closest("button");
      if (!button?.closest(".portfolio-panel:not([data-interactive])")) return;
      event.stopPropagation();
      pendingButton.current = button;
      if (panel.contains(button)) prepareWork();
    }
    window.addEventListener("click", rememberTap, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", prepareWork);
      window.removeEventListener("load", prepareWork);
      window.removeEventListener("click", rememberTap, true);
    };
  }, [panels]);

  useEffect(() => {
    function readLocation(event?: Event) {
      cancelAnimationFrame(navigationFrame.current);
      const hash = window.location.hash.slice(1);
      if (hash && !categories.includes(hash as Category)) return;
      const next = (hash || "work") as Category;
      if (hash || event) panels[next].prepare();
      setCategory(next);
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
  }, [panels]);

  function selectCategory(next: Category) {
    if (next !== category) {
      panels[next].prepare();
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
              onPointerEnter={() => panels[name].prepare()} onFocus={() => panels[name].prepare()}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                selectCategory(name);
              }} onKeyDown={event => handleKey(event, index)}>
              {categoryLabels[name]}<span className="portfolio-tab-count" aria-hidden="true">{categoryCounts[name]}</span>
              <span id={`gallery-count-${name}`} hidden>{categoryCounts[name]} {name === "awards" ? "awards" : "projects"}</span>
            </a>
          ))}
        </nav>
      </div>
      {categories.map(name => (
        <div key={name} className="portfolio-panel" id={panelId(name)} role="tabpanel" aria-labelledby={`gallery-tab-${name}`} hidden={category !== name}>
          <ProjectGrid category={name} onReady={onReady} ready={panels[name].ready} />
        </div>
      ))}
      <noscript>
        <style>{`.portfolio-navigation { display: none; } .portfolio-panel[hidden] { display: block !important; } .portfolio-panel + .portfolio-panel { margin-top: var(--section-space); }`}</style>
      </noscript>
    </section>
  );
}
