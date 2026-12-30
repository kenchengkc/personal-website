import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { AsterExperiment } from "@/components/studies/AsterExperiment";
import { MlflowExperiment } from "@/components/studies/MlflowExperiment";
import { QuantivExperiment } from "@/components/studies/QuantivExperiment";
import { RevisionExperiment } from "@/components/studies/RevisionExperiment";
import { StudyHeader } from "@/components/studies/StudyHeader";
import { StudyIllustration } from "@/components/studies/StudyIllustration";
import styles from "@/components/studies/study.module.css";
import { site } from "@/lib/site";

const studies = [
  {
    slug: "revision-index",
    name: "Revision Index",
    category: "work",
    title: "How did perfect recall hide 35 missing results?",
    description: "I delayed 52 embeddings in a replay of 30 searches over scikit-learn 1.7.2. Switch the reference collection below. The answers from Faiss stay the same, but the score changes.",
    method: "I embedded API summaries and questions with MiniLM and used Revision Index to compute exact top-five lists at the release cutoff. The replay shows a flat Faiss search. The separate probe test used an eight-partition IVF index. For the queue simulation, I used the previous release’s rankings to predict which embeddings to restore, then scored the choices against the next release’s published top five. With 15 repairs, excluding each test question plus random questions to match the module holdout’s sample size recovered 769.31 of 900 hits in expectation. Excluding the actual module recovered 758.61.",
    Experiment: RevisionExperiment,
    sources: [
      ["Replay and probe test", `${site.links.replay}/FAISS.md`],
      ["Recorded rankings", `${site.links.replay}/report.json.gz`],
      ["Repair policies", `${site.links.replay}/TRANSFER.md`],
      ["Matched control", `${site.links.replay}/SIZE_CONTROL.md`],
      ["Rust index", `${site.links.revision}/blob/main/src/retrieval.rs`],
    ],
  },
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
    description: "Quantiv forecasts the size of a stock’s move after earnings. Across 130,236 comparisons, its weighted mean absolute error was 17.7% lower than the benchmarks.",
    method: "Each point shows the mean absolute gap between the forecast and the actual move, in percentage points. I compared each prediction with a benchmark for the same observation. The two groups contain different stocks. The validation report rounds each value independently.",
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
