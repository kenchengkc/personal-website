import type { Ref } from "react";

export type EarlyRequest = HTMLScriptElement & { pending?: Promise<Response | null> };

// A Response body can only be consumed once, including after a remount.
export function takeRequest(script: EarlyRequest | null) {
  const pending = script?.pending;
  if (script) delete script.pending;
  return pending;
}

// WebKit can fetch an as="fetch" preload twice. Pass the original request to
// the component instead. On client navigation the script is inert and the
// consumer falls back to its ordinary fetch.
const startRequest = `{
  const script = document.currentScript;
  const { url, media } = script.dataset;
  if (!media || (!document.hidden && matchMedia(media).matches && (!location.hash || location.hash === "#home") && !scrollY)) {
    script.pending = fetch(url, { priority: "low" }).catch(() => null);
  }
}`;

export function EarlyFetch({ ref, url, media }: { ref: Ref<EarlyRequest>; url: string; media?: string }) {
  return <script ref={ref} data-url={url} data-media={media} dangerouslySetInnerHTML={{ __html: startRequest }} />;
}
