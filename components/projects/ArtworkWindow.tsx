"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { studyLinks } from "@/data/portfolio";
import { artworkModalChange } from "./playback-preferences";

type Study = keyof typeof studyLinks;

function WindowStudyLink({ study, name }: { study: Study; name: string }) {
  const { href, label } = studyLinks[study];
  return (
    <a className="window-study-link" href={href} target="_blank" rel="noopener noreferrer"
      title={label} aria-label={`Interactive study for ${name} (opens in a new tab)`}>
      Interactive study<ArrowUpRight size={14} aria-hidden />
    </a>
  );
}

/** One persistent scene moves into the browser's modal layer without restarting. */
export function ArtworkWindow({ name, title = name, study, className, children }: {
  name: string;
  title?: string;
  study?: Study;
  className?: string;
  children: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const restorePage = useRef<(() => void) | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => () => restorePage.current?.(), []);

  function expand() {
    const window = dialog.current;
    const placeholder = host.current;
    if (!window || !placeholder || window.matches(":modal")) return;
    placeholder.style.height = `${placeholder.getBoundingClientRect().height}px`;
    const page = document.documentElement;
    const overflow = page.style.overflow;
    const gutter = page.style.scrollbarGutter;
    // Reserving a new gutter shifts the preview on screens without one.
    if (page.clientWidth < globalThis.innerWidth) page.style.setProperty("scrollbar-gutter", "stable");
    page.style.setProperty("overflow", "hidden");
    restorePage.current = () => {
      page.style.setProperty("overflow", overflow);
      page.style.setProperty("scrollbar-gutter", gutter);
    };
    // A nonmodal dialog must be closed before showModal. Its children stay mounted.
    window.close();
    window.showModal();
    document.dispatchEvent(new Event(artworkModalChange));
    setExpanded(true);
  }

  function restore() {
    const window = dialog.current;
    if (!window?.matches(":modal")) return;
    window.close();
    window.show();
    document.dispatchEvent(new Event(artworkModalChange));
    restorePage.current?.();
    restorePage.current = null;
    if (host.current) host.current.style.removeProperty("height");
    setExpanded(false);
    expandButton.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!expanded) return;
    // History navigation can hide the entire panel containing the modal.
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", restore);
    };
  }, [expanded]);

  return <div ref={host} className={className ? `artwork-window-host ${className}` : "artwork-window-host"} data-window={name.toLowerCase()}>
    {/* WebKit otherwise puts the inline frame before Expand in the tab order. */}
    <dialog
      ref={dialog}
      open
      tabIndex={expanded ? undefined : -1}
      className="artwork-window-dialog"
      role={expanded ? "dialog" : "presentation"}
      aria-label={expanded ? `${name} enlarged preview` : undefined}
      aria-modal={expanded ? true : undefined}
      onCancel={event => { event.preventDefault(); restore(); }}
      onClick={event => {
        if (event.target !== event.currentTarget || !expanded) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) restore();
      }}
    >
      <div className="product-browser-titlebar artwork-window-titlebar">
        <div className="product-browser-dots">
          {expanded
            ? <button type="button" className="product-browser-dot" aria-label={`Close ${name} preview`} title="Close preview" onClick={restore}><span className="product-browser-light is-red" /></button>
            : <span className="product-browser-dot" aria-hidden="true"><span className="product-browser-light is-red" /></span>}
          <span className="product-browser-dot" aria-hidden="true"><span className="product-browser-light is-yellow" /></span>
          <button
            ref={expandButton}
            type="button"
            className="product-browser-dot"
            aria-label={`${expanded ? "Restore" : "Expand"} ${name} preview`}
            aria-haspopup={expanded ? undefined : "dialog"}
            aria-expanded={expanded}
            title={expanded ? "Restore preview" : "Expand preview"}
            onClick={expanded ? restore : expand}
          ><span className="product-browser-light is-green" /></button>
        </div>
        <span className="product-browser-domain">{title}</span>
        {study && <WindowStudyLink study={study} name={name} />}
      </div>
      <div className="artwork-window-content">{children}</div>
    </dialog>
  </div>;
}
