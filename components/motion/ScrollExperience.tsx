"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type Milestone = { label: string; title: string; parent: string | null; number: number; position: number; labelY: number };
const TITLES: Record<string, string> = {
  INTRO: "Introduction", COLUMBIA: "Education", SKILLS: "Skills",
  WORK: "Portfolio", AMAZON: "Amazon", QUANTIV: "Quantiv",
  RETRIEVAL: "SEC Retrieval", EMBERS: "Embers", RESEARCH: "Research",
  PAPERS: "Publications", CONTACT: "Contact",
};
const TICKS = Array.from({ length: 54 }, (_, i) => i);
const desktopQuery = "(min-width: 981px)";

function subscribeDesktop(notify: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export function ScrollExperience() {
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(desktopQuery).matches, () => false);
  return desktop ? <ScrollRuler /> : null;
}

function ScrollRuler() {
  const markerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackHeight, setTrackHeight] = useState(0);
  const percentRef = useRef<HTMLSpanElement>(null);
  const navigate = useRef<(index: number, keyboard: boolean) => void>(null);
  const [activeLabel, setActiveLabel] = useState("INTRO");
  const [milestones, setMilestones] = useState<Milestone[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    let active = "";
    let percent = -1;
    let disposed = false;
    let positions: number[] = [];
    let scrollable = 0;
    let height = 0;
    let needsMeasure = true;
    const scroller = document.scrollingElement ?? root;
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-scroll-section]"));
    let destination = -1;
    let previousTop = 0;

    function measure(top: number) {
      positions = sections.map(section => section.getBoundingClientRect().top + top);
      scrollable = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      height = trackRef.current?.getBoundingClientRect().height ?? 0;
      setTrackHeight(height);
      const stops = positions.map(position => scrollable ? Math.max(0, Math.min(1, position / scrollable)) : 0);
      // Keep the true stops fixed. Only displace labels when nearby headings
      // would overlap; connectors preserve their exact locations on the scale.
      const gap = window.innerHeight <= 520 ? 28 : 36;
      const labelPositions = stops.map(position => position * height);
      for (let i = 1; i < labelPositions.length; i++) {
        labelPositions[i] = Math.max(labelPositions[i], labelPositions[i - 1] + gap);
      }
      for (let i = labelPositions.length - 1; i >= 0; i--) {
        labelPositions[i] = Math.min(labelPositions[i], i === labelPositions.length - 1 ? height : labelPositions[i + 1] - gap);
      }
      let number = 0;
      const nextMilestones = sections.map((section, index) => {
        const label = section.dataset.scrollLabel ?? "SECTION";
        const parent = section.parentElement?.closest<HTMLElement>("[data-scroll-section]")?.dataset.scrollLabel ?? null;
        if (!parent) number++;
        return { label, title: TITLES[label] ?? label, parent, number, position: stops[index], labelY: labelPositions[index] };
      });
      setMilestones(previous => JSON.stringify(previous) === JSON.stringify(nextMilestones) ? previous : nextMilestones);
      needsMeasure = false;
    }

    function update() {
      frame = 0;
      const top = scroller.scrollTop;
      if (needsMeasure) measure(top);
      const progress = scrollable > 0 ? Math.max(0, Math.min(1, top / scrollable)) : 0;
      if (markerRef.current) markerRef.current.style.transform = `translateY(calc(${progress * height}px - 50%))`;
      const nextPercent = Math.round(progress * 100);
      if (percentRef.current?.firstChild && nextPercent !== percent) {
        percent = nextPercent;
        percentRef.current.firstChild.nodeValue = `${percent}%`;
      }
      // The last heading crossed wins, so a child project supersedes Work.
      const anchor = top + 1;
      let index = 0;
      for (let i = 0; i < positions.length; i++) {
        if (positions[i] <= anchor) index = i;
      }
      // Tall windows can put several headings at the same final stop. Keep
      // the chosen heading until the reader scrolls away from the bottom.
      if (scrollable > 0 && anchor >= scrollable) {
        index = positions[destination] >= scrollable - 1 ? destination : positions.length - 1;
      } else if (top < previousTop) {
        destination = -1;
      }
      previousTop = top;
      const next = sections[index]?.dataset.scrollLabel ?? "INTRO";
      if (next !== active) {
        active = next;
        setActiveLabel(next);
      }
    }

    function schedule() {
      if (!frame && !disposed) frame = requestAnimationFrame(update);
    }
    function invalidate() {
      needsMeasure = true;
      schedule();
    }

    navigate.current = (index, keyboard) => {
      const section = sections[index];
      destination = index;
      if (keyboard) {
        const target = section.querySelector<HTMLElement>('h1, h2, [role="tab"][aria-selected="true"]') ?? section;
        if (target.tabIndex < 0) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      section.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
      // Moving between coincident stops does not emit a scroll event.
      schedule();
    };

    // Project frames change the DOM constantly. Only section sizes affect the ruler.
    const resizeObserver = new ResizeObserver(invalidate);
    resizeObserver.observe(document.body);
    for (const section of sections) resizeObserver.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", invalidate);
    document.fonts.ready.then(() => { if (!disposed) invalidate(); });
    schedule();

    return () => {
      disposed = true;
      navigate.current = null;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", invalidate);
    };
  }, []);

  const activeParent = milestones.find(item => item.label === activeLabel)?.parent;
  return (
    <nav className="scroll-ruler" aria-label="Page sections" style={{ visibility: milestones.length === 0 ? "hidden" : undefined }}>
      <div ref={trackRef} className="ruler-track" aria-hidden="true">
        {TICKS.map(index => <span key={index} className={`ruler-tick${index % 7 === 0 ? " ruler-tick-long" : ""}`} />)}
        <div ref={markerRef} className="ruler-marker"><i /></div>
      </div>
      <svg className="ruler-connectors" viewBox={`0 0 30 ${trackHeight || 1}`} preserveAspectRatio="none" aria-hidden="true">
        {milestones.map(milestone => (
          <g key={milestone.label} className={milestone.label === activeLabel ? "is-active" : undefined}>
            <path d={`M 8 ${milestone.position * trackHeight} H 22 L 30 ${milestone.labelY}`} />
            <circle className="ruler-stop" data-label={milestone.label} cx="22" cy={milestone.position * trackHeight} r="1.5" />
          </g>
        ))}
      </svg>
      <div className="ruler-contents">
        <ol className="ruler-milestones">
          {milestones.map((milestone, index) => (
            <li className="ruler-section" key={milestone.label} style={{ top: milestone.labelY }}>
              <button
                type="button"
                className={`ruler-milestone${milestone.parent ? " ruler-subsection" : ""}${milestone.label === activeLabel ? " is-active" : ""}${milestone.label === activeParent ? " is-parent-active" : ""}`}
                aria-current={milestone.label === activeLabel ? "location" : undefined}
                aria-label={milestone.parent ? `${TITLES[milestone.parent] ?? milestone.parent}: ${milestone.title}` : undefined}
                onClick={event => navigate.current?.(index, event.detail === 0)}
              >
                {!milestone.parent && <span className="ruler-number" aria-hidden="true">{String(milestone.number).padStart(2, "0")}</span>}
                {milestone.title}
              </button>
            </li>
          ))}
        </ol>
        <div className="ruler-progress-label"><span>Page</span><span ref={percentRef}>0%</span></div>
      </div>
    </nav>
  );
}
