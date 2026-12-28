import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { BRAIN_ASSET_PATH } from "@/components/hero/brain-assets";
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
  const poster = join(process.cwd(), "public", BRAIN_ASSET_PATH[1], "rain-1x.webp");
  const preview = await sharp(poster).resize(360).webp({ quality: 16, effort: 6 }).toBuffer();
  return <style>{`@media (prefers-reduced-motion: no-preference) {
    .hero-binary-art[data-phase="raining"]:not([data-ready]) {
      background: #14202c url(data:image/webp;base64,${preview.toString("base64")}) center / cover;
    }
  }`}</style>;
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
