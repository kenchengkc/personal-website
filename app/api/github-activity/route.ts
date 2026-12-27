import { unstable_cache } from "next/cache";
import { parseCalendar } from "@/lib/github-calendar";
import { site } from "@/lib/site";

// Cache the validated data, not GitHub's HTML. A timeout or partial calendar
// during a background refresh must leave the last complete grid intact.
const loadCalendar = unstable_cache(async () => {
  const profile = new URL(site.socials.github);
  const response = await fetch(`${profile.origin}/users${profile.pathname}/contributions`, {
    headers: { "Accept-Language": "en-US" },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return parseCalendar(await response.text());
}, ["github-activity", site.socials.github], { revalidate: 1800 });

export async function GET() {
  try {
    return Response.json(await loadCalendar(), {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("Could not load GitHub activity", error);
    return new Response(null, { status: 502 });
  }
}
