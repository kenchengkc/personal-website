import { parseCalendar } from "@/lib/github-calendar";
import { site } from "@/lib/site";

export async function GET() {
  const profile = new URL(site.socials.github);
  try {
    const response = await fetch(`${profile.origin}/users${profile.pathname}/contributions`, {
      headers: { "Accept-Language": "en-US" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const days = parseCalendar(await response.text());
    return Response.json(days, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    console.error("Could not load GitHub activity", error);
    return new Response(null, { status: 502 });
  }
}
