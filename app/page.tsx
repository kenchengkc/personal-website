import { ScrollExperience } from "@/components/motion/ScrollExperience";
import { Hero } from "@/components/sections/Hero";
import { GitHubActivity } from "@/components/sections/GitHubActivity";
import { Columbia } from "@/components/sections/Columbia";
import { Skills } from "@/components/sections/Skills";
import { Projects } from "@/components/sections/Projects";
import { BlogList } from "@/components/sections/BlogList";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/sections/Footer";

export default function HomePage() {
  return (
    <>
      <ScrollExperience />
      <main className="site-main">
        <Hero />
        <Projects />
        <GitHubActivity />
        <Columbia />
        <Skills />
        <BlogList />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
