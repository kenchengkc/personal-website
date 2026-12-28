import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { AsterExperiment } from "@/components/studies/AsterExperiment";
import { MlflowExperiment } from "@/components/studies/MlflowExperiment";
import { QuantivExperiment } from "@/components/studies/QuantivExperiment";
import { StudyHeader } from "@/components/studies/StudyHeader";
import { StudyIllustration } from "@/components/studies/StudyIllustration";
import styles from "@/components/studies/study.module.css";
import { site } from "@/lib/site";
import { quantivReplay } from "@/data/portfolio";

const studies = [
  {
    slug: "mlflow",
    name: "MLflow",
    category: "work",
    title: "When does the faster query lose?",
    description: "I tested two PostgreSQL queries on the same million MLflow traces. Both found the oldest 100 eligible traces in the same order.",
    method: "I measured PostgreSQL planning and execution time on two saved queues of synthetic traces. Each result is the median of six runs. These cases show a reversal, but they can’t tell us exactly where the winner changes.",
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
    category: "research",
    title: "When does the GPU pay off?",
    description: "I ran the same financial simulation on a CPU and an A100 GPU. I varied the number of paths and kept the random inputs fixed.",
    method: "End-to-end time includes transfers, training, evaluation and independent checks. I counted GPU launches separately with NVIDIA Nsight Systems after warmup, using an A100 PCIe 40 GB, one objective and width eight.",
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
    category: "work",
    title: "How far will a stock move?",
    description: quantivReplay,
    method: "Each point shows the mean absolute error in percentage points for the original benchmark and the model at the same lead time. A single earnings event can appear at several lead times. The replay also calibrates each benchmark by lead time using earlier reports. The validation report rounds each value independently.",
    Experiment: QuantivExperiment,
    sources: [
      ["Validation report", site.links.quantivValidation],
      ["Calibration method", `${site.links.quantivRepo}/blob/main/docs/PAIRED_BENCHMARKS.md`],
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
  const title = `${study.title} – ${study.name} study by ${site.name}`;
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
  const { slug, category, title, description, Experiment, method, sources } = study;

  return (
    <main className={styles.study}>
      <StudyHeader key={slug} slug={slug}>
        <Link className={styles.brand} href="/">
          <ProfileAvatar />
          {site.name}
        </Link>
        <nav aria-label="Interactive studies">
          {studies.map(item => item.slug === slug
            ? <a key={slug} href={`/projects/${slug}`} aria-current="page">{item.name}</a>
            : <Link key={item.slug} href={`/projects/${item.slug}`}>{item.name}</Link>)}
        </nav>
      </StudyHeader>
      <div className={styles.intro}>
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <StudyIllustration slug={slug} />
      </div>
      <div id="study-view" className={styles.view} tabIndex={-1}><Experiment key={slug} /></div>
      <details className={styles.method} key={slug}>
        <summary>Method and sources <ChevronDown size={16} aria-hidden /></summary>
        <p>{method}</p>
        <div className={styles.sources}>
          {sources.map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer">
              {label}<ArrowUpRight size={15} aria-hidden />
            </a>
          ))}
        </div>
      </details>
      <Link className={styles.back} href={`/#${category}`}><ArrowLeft size={16} aria-hidden />Back to {category}</Link>
    </main>
  );
}
