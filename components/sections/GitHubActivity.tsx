"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { EarlyFetch, takeRequest, type EarlyRequest } from "@/components/EarlyFetch";
import { ArrowUpRight, GitHub } from "@/components/icons/Icons";
import { useFullPreview } from "@/components/projects/playback-preferences";
import { sixMonthStart, type ContributionDay } from "@/lib/github-calendar";
import { site } from "@/lib/site";

const shades = [0, 1, 2, 3, 4];
const dayLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const shortDayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-US");
const mobileQuery = "(max-width: 640px)";
const calendarUrl = "/api/github-activity";

function subscribeWidth(notify: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function formatDay(day: ContributionDay, mobile = false) {
  return (mobile ? shortDayLabel : dayLabel).format(Date.parse(day.date));
}

function contributions(count: number) {
  return `${number.format(count)} contribution${count === 1 ? "" : "s"}`;
}

function calendar(days: ContributionDay[], mobile: boolean) {
  const first = mobile ? sixMonthStart(days) : 0;
  // GitHub starts on Sunday. Keep the first partial week's earlier cells empty.
  const origin = first - first % 7;
  const weeks = Math.ceil((days.length - origin) / 7);
  const paths = shades.map(() => "");
  const months = [];
  let total = 0;
  for (let i = first; i < days.length; i++) {
    const day = days[i];
    total += day.count;
    const col = Math.floor((i - origin) / 7);
    const row = i % 7;
    paths[day.level] += `M${col * 16 + 3} ${row * 16 + 3}h10v10h-10Z`;
    if (row === 0 && Number(day.date.slice(-2)) <= 7 && i + 7 < days.length) {
      months.push({ col, name: monthLabel.format(Date.parse(day.date)) });
    }
  }
  return { first, origin, weeks, paths, months, total };
}

export function GitHubActivity() {
  const root = useRef<HTMLElement>(null);
  const request = useRef<EarlyRequest>(null);
  const tiles = useRef<SVGSVGElement>(null);
  const nearby = useFullPreview(root);
  const mobile = useSyncExternalStore(subscribeWidth, () => window.matchMedia(mobileQuery).matches, () => false);
  const [days, setDays] = useState<ContributionDay[] | null>();
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    async function load() {
      const response = await (takeRequest(request.current) ?? fetch(calendarUrl, { signal: controller.signal }));
      if (!response?.ok) throw new Error("GitHub activity unavailable");
      const calendar = await response.json();
      if (!controller.signal.aborted) setDays(calendar);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setDays(null);
    });
    return () => controller.abort();
  }, [nearby]);

  const grid = useMemo(() => days && calendar(days, mobile), [days, mobile]);
  const active = grid && selected !== null && selected >= grid.first ? selected : null;
  const activeDay = days && active !== null ? days[active] : null;
  const sliderDay = activeDay ?? days?.at(-1);
  const hasMobileSelection = mobile && active !== null;

  useEffect(() => {
    if (!hasMobileSelection) return;
    function clearOutsideGrid(event: Event) {
      if (event.target instanceof Node && !tiles.current?.contains(event.target)) setSelected(null);
    }
    document.addEventListener("pointerup", clearOutsideGrid, true);
    return () => document.removeEventListener("pointerup", clearOutsideGrid, true);
  }, [hasMobileSelection]);

  function inspect(event: PointerEvent<SVGSVGElement>) {
    if (!days || !grid) return;
    if (mobile && event.target === event.currentTarget) {
      setSelected(null);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) / box.width * grid.weeks);
    const row = Math.floor((event.clientY - box.top) / box.height * 7);
    const index = grid.origin + col * 7 + row;
    const inside = col >= 0 && col < grid.weeks && row >= 0 && row < 7;
    const next = inside && index >= grid.first && index < days.length ? index : null;
    setSelected(previous => mobile && previous === next ? null : next);
  }

  return (
    <figure ref={root} id="github-activity" className="narrative-section github-activity" aria-busy={days === undefined}>
      <figcaption>
        <a href={site.socials.github} target="_blank" rel="noopener noreferrer">
          <GitHub size={20} /> GitHub activity <ArrowUpRight />
        </a>
        {grid && <span>
          <strong>{contributions(activeDay?.count ?? grid.total)}</strong>
          {activeDay ? ` on ${formatDay(activeDay, mobile)}` : mobile ? " in 6 mo" : " in the last year"}
        </span>}
      </figcaption>
      <EarlyFetch ref={request} url={calendarUrl} />
      <div className="github-calendar">
        {grid && days && sliderDay && <input type="range" min={grid.first} max={days.length - 1} value={active ?? days.length - 1}
          aria-label="GitHub contributions by day" aria-valuetext={`${contributions(sliderDay.count)} on ${formatDay(sliderDay)}`}
          onFocus={() => setSelected(days.length - 1)} onBlur={() => setSelected(null)}
          onChange={event => setSelected(event.target.valueAsNumber)} />}
        <div className="github-months" aria-hidden="true">
          {grid?.months.map(({ col, name }) => (
            <span key={col} style={{ left: `min(${100 * col / grid.weeks}%, 100% - 2em)` }}>{name}</span>
          ))}
        </div>
        <div className="github-weeks" aria-hidden={days !== null}>
          {days === null
            ? <span role="status">Calendar unavailable</span>
            : <div className="github-weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div>}
          {grid && <svg ref={tiles} viewBox={`0 0 ${grid.weeks * 16} 112`} preserveAspectRatio="none"
            onPointerUp={mobile ? inspect : undefined}
            onPointerDown={mobile ? undefined : inspect} onPointerMove={mobile ? undefined : inspect}
            onPointerLeave={event => { if (!mobile && event.pointerType === "mouse") setSelected(null); }}>
            {grid.paths.map((path, level) => <path key={level} data-level={level} d={path} />)}
            {active !== null &&
              <rect pointerEvents="none" x={Math.floor((active - grid.origin) / 7) * 16 + 1} y={active % 7 * 16 + 1} width="14" height="14" rx="2" />}
          </svg>}
        </div>
      </div>
    </figure>
  );
}
