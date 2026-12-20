"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ArrowUpRight, GitHub } from "@/components/icons/Icons";
import { useFullPreview } from "@/components/projects/playback-preferences";
import type { ContributionDay } from "@/lib/github-calendar";
import { site } from "@/lib/site";

const shades = [0, 1, 2, 3, 4];
const dayLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-US");

function describe(day: ContributionDay) {
  return `${dayLabel.format(Date.parse(day.date))} · ${number.format(day.count)} contribution${day.count === 1 ? "" : "s"}`;
}

// The two halves sit side by side on desktop and stack on narrow screens.
// One path per shade keeps the year to ten paths instead of hundreds of nodes.
function halfYear(days: ContributionDay[], start: number, weeks: number) {
  const paths = shades.map(() => "");
  const months = [];
  for (let i = 0; i < weeks * 7; i++) {
    const day = days[start + i];
    if (!day) break;
    const col = Math.floor(i / 7);
    const row = i % 7;
    paths[day.level] += `M${col * 16 + 3} ${row * 16 + 3}h10v10h-10Z`;
    if (row === 0 && Number(day.date.slice(-2)) <= 7 && start + i + 7 < days.length) {
      months.push({ col, name: monthLabel.format(Date.parse(day.date)) });
    }
  }
  return { start, weeks, paths, months };
}

export function GitHubActivity() {
  const root = useRef<HTMLElement>(null);
  const nearby = useFullPreview(root);
  const [days, setDays] = useState<ContributionDay[] | null>();
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/github-activity", { signal: controller.signal });
      if (!response.ok) throw new Error("GitHub activity unavailable");
      setDays(await response.json());
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setDays(null);
    });
    return () => controller.abort();
  }, [nearby]);

  const { halves, total } = useMemo(() => ({
    halves: [halfYear(days ?? [], 0, 27), halfYear(days ?? [], 27 * 7, 26)],
    total: days?.reduce((sum, day) => sum + day.count, 0),
  }), [days]);
  const active = selected === null ? undefined : days?.[selected];

  function inspect(event: PointerEvent<SVGSVGElement>, start: number, weeks: number) {
    if (!days) return;
    const box = event.currentTarget.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) / box.width * weeks);
    const row = Math.floor((event.clientY - box.top) / box.height * 7);
    const index = start + col * 7 + row;
    const inside = col >= 0 && col < weeks && row >= 0 && row < 7;
    setSelected(inside && days[index] ? index : null);
  }

  return (
    <figure ref={root} id="github-activity" className="narrative-section github-activity" aria-busy={days === undefined}>
      <figcaption>
        <a href={site.socials.github} target="_blank" rel="noopener noreferrer">
          <GitHub size={20} /> GitHub activity <ArrowUpRight />
        </a>
        {total !== undefined && <span>{number.format(total)} contributions in the last year</span>}
        {days === null && <span>Calendar unavailable</span>}
      </figcaption>
      {days !== null && <>
        <div className="github-year">
          {/* One keyboard stop for the whole year. Pointer input maps directly to a square. */}
          {days && <input type="range" min={0} max={days.length - 1} value={selected ?? days.length - 1}
            aria-label="GitHub contributions by day" aria-valuetext={describe(active ?? days[days.length - 1])}
            onFocus={() => setSelected(days.length - 1)} onBlur={() => setSelected(null)}
            onChange={event => setSelected(event.target.valueAsNumber)} />}
          {halves.map(({ start, weeks, months, paths }) => (
            <div className="github-half" key={start} style={{ flexGrow: weeks }} aria-hidden="true">
              <div className="github-months">
                {months.map(({ col, name }) => (
                  <span key={col} style={{ left: `min(${100 * col / weeks}%, 100% - 2em)` }}>{name}</span>
                ))}
              </div>
              <div className="github-weeks">
                <div className="github-weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div>
                <svg viewBox={`0 0 ${weeks * 16} 112`}
                  onPointerDown={event => inspect(event, start, weeks)}
                  onPointerMove={event => inspect(event, start, weeks)}
                  onPointerLeave={event => { if (event.pointerType === "mouse") setSelected(null); }}>
                  {paths.map((path, level) => <path key={level} data-level={level} d={path} />)}
                  {active && selected !== null && selected >= start && selected < start + weeks * 7 &&
                    <rect x={Math.floor((selected - start) / 7) * 16 + 1} y={selected % 7 * 16 + 1} width="14" height="14" rx="2" />}
                </svg>
              </div>
            </div>
          ))}
        </div>
        <div className="github-key">
          <span>{active && describe(active)}</span>
          <span className="github-legend" aria-hidden="true">Less {shades.map(level => <i key={level} data-level={level} />)} More</span>
        </div>
      </>}
    </figure>
  );
}
