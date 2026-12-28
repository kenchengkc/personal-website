import { parseCalendar } from "@/lib/github-calendar";
import { site } from "@/lib/site";

export async function fetchCalendar(timeout: number) {
  const profile = new URL(site.socials.github);
  const response = await fetch(`${profile.origin}/users${profile.pathname}/contributions`, {
    headers: { "Accept-Language": "en-US" },
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return parseCalendar(await response.text());
}
