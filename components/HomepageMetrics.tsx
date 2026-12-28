"use client";

import { lazy, Suspense, useEffect, useState } from "react";

const Report = lazy(() => import("./ReportVitals"));

export function HomepageMetrics() {
  const [sampled, setSampled] = useState(false);
  useEffect(() => {
    if (navigator.doNotTrack === "1" || ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return;
    if (Math.random() >= 0.1) return;
    const start = () => setSampled(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);
  return sampled ? <Suspense fallback={null}><Report /></Suspense> : null;
}
