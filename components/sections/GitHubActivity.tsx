import { unstable_cache } from "next/cache";
import fallback from "@/data/github-activity.json";
import { fetchCalendar } from "@/lib/github-activity";
import { packCalendar } from "@/lib/github-calendar";
import { site } from "@/lib/site";
import { GitHubActivityClient } from "./GitHubActivityClient";

// Key the build snapshot by day so a restored build cache can refresh it
// without adding a revalidation interval to the static home page.
const buildSnapshot = unstable_cache(async () => packCalendar(await fetchCalendar(1500)),
  ["github-build", site.socials.github, new Date().toISOString().slice(0, 10)]);

export async function GitHubActivity() {
  // The offline copy comes from this site's validated public API. Both
  // snapshots display their end date until the browser refresh succeeds.
  const snapshot = await buildSnapshot().catch(() => fallback);
  return <GitHubActivityClient snapshot={snapshot} />;
}
