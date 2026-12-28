"use client";

import { useCallback, useEffect, useRef } from "react";
import { useReportWebVitals } from "next/web-vitals";

export default function ReportVitals() {
  const values = useRef<Record<string, number>>({});
  useReportWebVitals(useCallback(({ name, value }) => {
    if (name !== "FID") values.current[name] = name === "CLS" ? +value.toFixed(3) : Math.round(value);
  }, []));

  useEffect(() => {
    const device = !navigator.maxTouchPoints && !matchMedia("(any-pointer: coarse)").matches ? "desktop" :
      Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!navigation || navigation.type === "back_forward") return;
    const metrics = values.current;
    metrics.TTFB = Math.round(navigation.responseStart);
    // Send at most one small first-party report. The Web Vitals observers
    // finalize LCP, CLS and INP when the document is hidden.
    function report() {
      if (!document.hidden) return;
      document.removeEventListener("visibilitychange", report);
      for (const name of ["hero-ready", "wall-ready"]) {
        const mark = performance.getEntriesByName(name, "mark")[0];
        if (mark) metrics[name] = Math.round(mark.startTime);
      }
      void fetch("/api/vitals", {
        method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device, ...metrics }),
      }).catch(() => {});
    }
    document.addEventListener("visibilitychange", report);
    return () => document.removeEventListener("visibilitychange", report);
  }, []);
  return null;
}
