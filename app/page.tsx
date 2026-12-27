import { ScrollExperience } from "@/components/motion/ScrollExperience";
import { Hero } from "@/components/sections/Hero";
import { GitHubActivity } from "@/components/sections/GitHubActivity";
import { Columbia } from "@/components/sections/Columbia";
import { Skills } from "@/components/sections/Skills";
import { Projects } from "@/components/sections/Projects";
import { BlogList } from "@/components/sections/BlogList";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/sections/Footer";
import "./project-artwork.css";
import "./animated-artwork.css";
import "./amazon-artwork.css";
import "./model-artwork.css";
import "./mlflow-artwork.css";
import "./study-figures.css";
import "./speed-artwork.css";
import "./cvrp-artwork.css";
import "./product-flow-artwork.css";
import "./product-browser-preview.css";
import "./artwork-window.css";
import "./portfolio.css";
import "./skills.css";
import "./publications.css";

export default function HomePage() {
  return (
    <>
      <ScrollExperience />
      <main className="site-main">
        <Hero />
        <GitHubActivity />
        <Projects />
        <Columbia />
        <Skills />
        <BlogList />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
