import { unstable_cache } from "next/cache";
import { fetchCalendar } from "@/lib/github-activity";
import { site } from "@/lib/site";

// Cache the validated data, not GitHub's HTML. A timeout or partial calendar
// during a background refresh must leave the last complete grid intact.
const loadCalendar = unstable_cache(() => fetchCalendar(5000), ["github-activity", site.socials.github], { revalidate: 1800 });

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
