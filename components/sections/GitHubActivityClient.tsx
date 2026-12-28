"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { ArrowUpRight, GitHub } from "@/components/icons/Icons";
import { useFullPreview } from "@/components/projects/playback-preferences";
import { isCompleteCalendar, sixMonthStart, unpackCalendar, type CalendarSnapshot, type ContributionDay } from "@/lib/github-calendar";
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
  return { mobile, first, origin, weeks, paths, months, total };
}

export function GitHubActivityClient({ snapshot }: { snapshot: CalendarSnapshot }) {
  const root = useRef<HTMLElement>(null);
  const tap = useRef<{ id: number; x: number; y: number } | null>(null);
  const nearby = useFullPreview(root);
  const mobile = useSyncExternalStore<boolean | null>(subscribeWidth, () => window.matchMedia(mobileQuery).matches, () => null);
  const interactive = mobile !== null;
  const [fresh, setFresh] = useState<ContributionDay[] | null>(null);
  const days = useMemo(() => fresh ?? unpackCalendar(snapshot), [fresh, snapshot]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (interactive) performance.mark("wall-ready");
  }, [interactive]);

  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    async function load() {
      const response = await fetch(calendarUrl, { signal: controller.signal, priority: "low" });
      if (!response.ok) return;
      const calendar: unknown = await response.json();
      if (!controller.signal.aborted && isCompleteCalendar(calendar)) setFresh(calendar);
    }
    // Keep the dated chart if the network or upstream calendar is unavailable.
    void load().catch(() => {});
    return () => controller.abort();
  }, [nearby]);

  useEffect(() => {
    if (fresh) performance.mark("wall-fresh");
  }, [fresh]);

  // CSS picks the correct range before hydration, even with scripting off.
  // Once the media query is available keep only the interactive range.
  const grids = useMemo(() => (mobile === null ? [false, true] : [mobile]).map(short => calendar(days, short)), [days, mobile]);
  const grid = grids[0];
  // A refresh can roll over a week. Preserve the selected date, not its offset.
  const index = selected === null ? -1 : days.findIndex(day => day.date === selected);
  const active = index >= grid.first ? index : null;
  const activeDay = active === null ? null : days[active];
  const last = days[days.length - 1];
  const sliderDay = activeDay ?? last;
  const hasSelection = active !== null;

  useEffect(() => {
    if (!hasSelection) return;
    function clearOutsideGrid(event: Event) {
      if (event.target instanceof Element && !event.target.closest("#github-activity .github-weeks svg")) setSelected(null);
    }
    document.addEventListener("pointerup", clearOutsideGrid, true);
    return () => document.removeEventListener("pointerup", clearOutsideGrid, true);
  }, [hasSelection]);

  function inspect(event: PointerEvent<SVGSVGElement>, toggle: boolean) {
    if (toggle && event.target === event.currentTarget) {
      setSelected(null);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) / box.width * grid.weeks);
    const row = Math.floor((event.clientY - box.top) / box.height * 7);
    const index = grid.origin + col * 7 + row;
    const inside = col >= 0 && col < grid.weeks && row >= 0 && row < 7;
    const next = inside && index >= grid.first ? days[index]?.date ?? null : null;
    setSelected(previous => toggle && previous === next ? null : next);
  }

  // A wide iPad still uses touch. Only a mouse in the wide layout hovers.
  // Let native scrolling win if a finger moves or WebKit cancels the gesture.
  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    tap.current = null;
    if (!event.isPrimary || event.button !== 0) return;
    if (!mobile && event.pointerType === "mouse") return inspect(event, false);
    tap.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!mobile && event.pointerType === "mouse") return inspect(event, false);
    const start = tap.current;
    if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      tap.current = null;
    }
  }

  function pointerUp(event: PointerEvent<SVGSVGElement>) {
    const start = tap.current;
    tap.current = null;
    if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8) {
      inspect(event, true);
    }
  }

  return (
    <figure ref={root} id="github-activity" className="narrative-section github-activity">
      <figcaption>
        <a href={site.socials.github} target="_blank" rel="noopener noreferrer">
          <GitHub size={20} /> GitHub activity <ArrowUpRight />
        </a>
        {grids.map(({ mobile, total }) => (
          <span key={String(mobile)} data-range={mobile ? "short" : "year"}>
            {activeDay ? <><strong>{contributions(activeDay.count)}</strong> on {formatDay(activeDay, mobile)}</>
              : fresh ? <><strong>{contributions(total)}</strong>{mobile ? " in 6 mo" : " in the last year"}</>
              : <><strong>{number.format(total)}</strong> · {mobile ? "6 mo" : "Year"} to {formatDay(last)}</>}
          </span>
        ))}
      </figcaption>
      <div className="github-calendar">
        {interactive && <input type="range" min={grid.first} max={days.length - 1} value={active ?? days.length - 1}
          aria-label="GitHub contributions by day" aria-valuetext={`${contributions(sliderDay.count)} on ${formatDay(sliderDay)}`}
          onFocus={() => setSelected(last.date)} onBlur={() => setSelected(null)}
          onChange={event => setSelected(days[event.target.valueAsNumber].date)} />}
        {grids.map(grid => (
          <div key={String(grid.mobile)} data-range={grid.mobile ? "short" : "year"}>
            <div className="github-months" aria-hidden="true">
              {grid.months.map(({ col, name }) => (
                <span key={col} style={{ left: `min(${100 * col / grid.weeks}%, 100% - 2em)` }}>{name}</span>
              ))}
            </div>
            <div className="github-weeks" aria-hidden="true">
              <div className="github-weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div>
              <svg viewBox={`0 0 ${grid.weeks * 16} 112`} preserveAspectRatio="none"
                onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
                onPointerCancel={() => { tap.current = null; }}
                onPointerLeave={event => { if (!mobile && event.pointerType === "mouse") setSelected(null); }}>
                {grid.paths.map((path, level) => <path key={level} data-level={level} d={path} />)}
                {active !== null &&
                  <rect pointerEvents="none" x={Math.floor((active - grid.origin) / 7) * 16 + 1} y={active % 7 * 16 + 1} width="14" height="14" rx="2" />}
              </svg>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
