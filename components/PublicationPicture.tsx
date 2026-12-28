"use client";

import { useRef, type ReactNode } from "react";
import { useFullPreview } from "@/components/projects/playback-preferences";

// Native lazy loading can fetch both papers during the first tablet paint.
// Keep the original image as the native fallback when scripts are disabled.
export function PublicationPicture({ preview, children }: { preview: string; children: ReactNode }) {
  const root = useRef<HTMLPictureElement>(null);
  const nearby = useFullPreview(root);
  return <picture ref={root}>
    {!nearby && <source media="(scripting: enabled)" srcSet={preview} />}
    {children}
  </picture>;
}
