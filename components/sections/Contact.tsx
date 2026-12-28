"use client";

import { useState } from "react";
import { ArrowUpRight, GitHub, LinkedIn, Scholar } from "@/components/icons/Icons";
import { site } from "@/lib/site";

export function Contact() {
  const [copied, setCopied] = useState(false);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      className="contact-section"
      id="contact"
      data-scroll-section
      data-scroll-label="CONTACT"
    >
      <div className="reading-column">
        <h2 className="section-kicker">Contact</h2>

        <p className="contact-intro">
          I’d love to hear about 2028 new grad SWE or quant developer roles at AI
          labs, trading firms, and hedge funds, as well as open-source projects
          I can contribute to.
        </p>

        <div className="contact-email-row">
          <a className="contact-email" href={`mailto:${site.email}`}>
            {site.email}<ArrowUpRight />
          </a>
          <button type="button" className="contact-copy" onClick={copyEmail} aria-label={copied ? "Email copied" : "Copy email address"}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="contact-links">
          <a href={site.socials.github} target="_blank" rel="noopener noreferrer">
            <GitHub />
            <span>GitHub</span>
            <ArrowUpRight />
          </a>
          <a href={site.socials.linkedin} target="_blank" rel="noopener noreferrer">
            <LinkedIn />
            <span>LinkedIn</span>
            <ArrowUpRight />
          </a>
          <a href={site.socials.scholar} target="_blank" rel="noopener noreferrer">
            <Scholar />
            <span>Scholar</span>
            <ArrowUpRight />
          </a>
          <a
            href={site.socials.columbiaEngineering}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>Columbia</span>
            <ArrowUpRight />
          </a>
        </div>
      </div>
    </section>
  );
}
