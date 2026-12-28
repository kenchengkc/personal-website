export type ContributionDay = {
  date: string;
  count: number;
  level: number;
};

// Dates are consecutive. Only send the first date, counts and exact GitHub
// shades through the server component boundary instead of 365+ objects.
export function packCalendar(days: ContributionDay[]) {
  return {
    start: days[0].date,
    counts: days.map(day => day.count),
    levels: days.map(day => day.level).join(""),
  };
}

export type CalendarSnapshot = ReturnType<typeof packCalendar>;

export function unpackCalendar({ start, counts, levels }: CalendarSnapshot): ContributionDay[] {
  const first = Date.parse(start);
  return counts.map((count, index) => ({
    date: new Date(first + index * 86_400_000).toISOString().slice(0, 10),
    count,
    level: Number(levels[index]),
  }));
}

export function isCompleteCalendar(days: unknown): days is ContributionDay[] {
  if (!Array.isArray(days) || days.length < 365 || days.length > 371) return false;
  const first = Date.parse(days[0]?.date);
  return new Date(first).getUTCDay() === 0 && days.every((day, index) =>
    typeof day?.date === "string" && Date.parse(day.date) === first + index * 86_400_000 &&
    Number.isSafeInteger(day.count) && day.count >= 0 &&
    Number.isInteger(day.level) && day.level >= 0 && day.level <= 4);
}

export function sixMonthStart(days: ContributionDay[]) {
  const end = new Date(days[days.length - 1].date);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth() - 6;
  // Clamp dates such as August 31 to February's last day before counting back.
  const cutoff = Math.min(Date.UTC(year, month, end.getUTCDate()), Date.UTC(year, month + 1, 0));
  const visibleDays = (end.getTime() - cutoff) / 86_400_000;
  return days.length - visibleDays;
}

// GitHub publishes the grid in weekday order. The adjacent tooltip holds the
// exact count, while data-level gives the shade used on the public profile.
export function parseCalendar(html: string): ContributionDay[] {
  const cells = html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"[^>]*>\s*<\/td>\s*<tool-tip[^>]*>(No|[\d,]+) contributions? on /g);
  const days = Array.from(cells, ([, date, level, count]) => ({
    date,
    count: count === "No" ? 0 : Number(count.replaceAll(",", "")),
    level: Number(level),
  })).sort((a, b) => a.date.localeCompare(b.date));

  // Reject incomplete calendars instead of showing missing data as inactivity.
  const total = html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\b/);
  if (!isCompleteCalendar(days) ||
      !total || Number(total[1].replaceAll(",", "")) !== days.reduce((sum, day) => sum + day.count, 0)) {
    throw new Error("Incomplete GitHub contribution calendar");
  }
  return days;
}
