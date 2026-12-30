import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { brainPreloadMedia, rainPoster } from "@/components/hero/brain-assets";
import { LOOP_HEIGHT } from "@/components/hero/brain-layout";
import { BRAIN_HEIGHT } from "@/components/hero/brain-particles";
import { ScrollExperience } from "@/components/motion/ScrollExperience";
import { HomepageMetrics } from "@/components/HomepageMetrics";
import { Hero } from "@/components/sections/Hero";
import { GitHubActivity } from "@/components/sections/GitHubActivity";
import { Columbia } from "@/components/sections/Columbia";
import { Skills } from "@/components/sections/Skills";
import { Projects } from "@/components/sections/Projects";
import { BlogList } from "@/components/sections/BlogList";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/sections/Footer";
import "./intro.css";

// Include the gallery CSS in the static page, after the intro. Importing
// it in the head makes the browser parse every project style before the name.
const galleryFiles = [
  "project-artwork.css",
  "animated-artwork.css",
  "amazon-artwork.css",
  "model-artwork.css",
  "mlflow-artwork.css",
  "study-figures.css",
  "speed-artwork.css",
  "cvrp-artwork.css",
  "product-flow-artwork.css",
  "product-browser-preview.css",
  "artwork-window.css",
  "portfolio.css",
  "skills.css",
  "publications.css",
];

async function GalleryStyles() {
  const styles = await Promise.all(galleryFiles.map(file => readFile(join(process.cwd(), "app", file), "utf8")));
  return <style>{styles.join("\n")}</style>;
}

// The full poster can take seconds to arrive on mobile. Create a small
// first frame at build time without making the headline wait for its bytes.
async function RainPreview() {
  const poster = join(process.cwd(), "public", rainPoster(1));
  const preview = await sharp(poster).resize(360).webp({ quality: 16, effort: 6 }).toBuffer();
  return <style>{`
    @media (prefers-reduced-motion: no-preference) {
      .hero-binary-art[data-phase="raining"]:not([data-ready]) {
        --rain-preview: url(data:image/webp;base64,${preview.toString("base64")});
        --rain-height: ${LOOP_HEIGHT / BRAIN_HEIGHT};
      }
    }
    ${([1, 2] as const).map(scale => `@media ${brainPreloadMedia("no-preference", scale)} {
      .hero-binary-art { --rain-poster: url(${rainPoster(scale)}); }
    }`).join("")}
  `}</style>;
}

export default function HomePage() {
  return (
    <>
      <ScrollExperience />
      <main className="site-main">
        <Hero>
          <RainPreview />
          <GalleryStyles />
        </Hero>
        <GitHubActivity />
        <Projects />
        <Columbia />
        <Skills />
        <BlogList />
        <Contact />
      </main>
      <Footer />
      {process.env.VERCEL === "1" ? <HomepageMetrics /> : null}
    </>
  );
}
