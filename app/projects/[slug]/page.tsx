import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AsterExperiment } from "@/components/studies/AsterExperiment";
import { MlflowExperiment } from "@/components/studies/MlflowExperiment";
import { QuantivExperiment } from "@/components/studies/QuantivExperiment";
import { CopyStudyLink } from "@/components/studies/StudyControls";
import styles from "@/components/studies/study.module.css";
import { site } from "@/lib/site";

const studies = [
  {
    slug: "mlflow",
    name: "MLflow",
    topic: "PostgreSQL",
    category: "work",
    title: "Finding the next 100 traces",
    description: "I compared two ways to find the oldest eligible traces in a database of one million synthetic MLflow traces. The faster query depends on what’s already archived.",
    Experiment: MlflowExperiment,
    sources: [
      ["Query plans", site.links.mlflowPlans],
      ["Benchmark code", site.links.mlflowRepo],
      ["Retry study", site.links.mlflowRetries],
    ],
  },
  {
    slug: "aster",
    name: "Aster",
    topic: "GPU computing",
    category: "research",
    title: "When does the GPU pay off?",
    description: "I ran the same financial simulation on CPU and GPU, keeping the random inputs fixed. Changing the number of simulated paths changes which approach wins.",
    Experiment: AsterExperiment,
    sources: [
      ["Performance study", `${site.links.aster}/#evidence`],
      ["Profiler report", `${site.links.aster}/evidence/cuda-launch-2026-11-04/report.txt`],
      ["Aster", site.links.aster],
    ],
  },
  {
    slug: "quantiv",
    name: "Quantiv",
    topic: "Model validation",
    category: "work",
    title: "How far will a stock move?",
    description: "I forecast the size of the price move after earnings. Across 130,236 matched observations, Quantiv’s weighted mean absolute error was 17.7% lower than its benchmarks.",
    Experiment: QuantivExperiment,
    sources: [
      ["Validation report", site.links.quantivValidation],
      ["Forecast calendar", site.links.quantiv],
      ["Source code", site.links.quantivRepo],
    ],
  },
] as const;

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return studies.map(({ slug }) => ({ slug }));
}

async function getStudy(params: Props["params"]) {
  const { slug } = await params;
  const study = studies.find(item => item.slug === slug);
  if (!study) notFound();
  return study;
}

export async function generateMetadata({ params }: Props) {
  const study = await getStudy(params);
  const title = `${study.name} · ${study.title} – ${site.name}`;
  const url = `/projects/${study.slug}`;
  return {
    title,
    description: study.description,
    alternates: { canonical: url },
    openGraph: { title, description: study.description, url, type: "article" },
  };
}

export default async function StudyPage({ params }: Props) {
  const study = await getStudy(params);
  const { name, topic, category, title, description, Experiment, sources } = study;
  const next = studies[(studies.indexOf(study) + 1) % studies.length];
  const back = `/#${category}`;

  return (
    <main className={styles.study}>
      <header>
        <div className={styles.crumbs}>
          <Link href={back}>{name}</Link>
          <ChevronRight size={14} aria-hidden />
          {topic}
          <CopyStudyLink key={study.slug} />
        </div>
        <h1>{title}</h1>
        <p className={styles.intro}>{description}</p>
      </header>
      <Experiment />
      <div className={styles.sources}>
        {sources.map(([label, href]) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer">
            {label}<ArrowUpRight size={15} aria-hidden />
          </a>
        ))}
      </div>
      <nav className={styles.next} aria-label="Project navigation">
        <Link href={back}><ArrowLeft size={16} aria-hidden />Back to {category}</Link>
        <Link href={`/projects/${next.slug}`}>{next.name}<ArrowRight size={16} aria-hidden /></Link>
      </nav>
    </main>
  );
}
