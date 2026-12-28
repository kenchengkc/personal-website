"use client";

import { mediaUrl } from "@/lib/media";
import { useRef, useState } from "react";
import { ChartScatter, ChevronDown, Database } from "lucide-react";
import { useFullPreview } from "@/components/projects/playback-preferences";
import { ArrowUpRight } from "@/components/icons/Icons";
import { studyLinks } from "@/data/portfolio";
import { site } from "@/lib/site";

type SkillGroup = {
  label: string;
  skills: string[];
  concepts?: string[];
  additional?: string[];
  example: { href: string; label: string };
};

const skillGroups: SkillGroup[] = [
  {
    label: "Languages",
    skills: ["Python", "SQL", "C++", "TypeScript", "Java", "Go", "JavaScript", "C", "Bash"],
    example: { href: site.links.mlflowPlans, label: "MLflow query plans" },
  },
  {
    label: "ML Infrastructure",
    skills: ["MLflow", "CUDA", "Kubernetes", "Docker", "AWS (Lambda, S3, EC2, CDK)", "Linux"],
    concepts: ["Distributed Systems", "GPU Profiling"],
    additional: ["Batch Inference", "LLM Tracing", "Inference Optimization", "Kernel Fusion"],
    example: { href: `${studyLinks.aster.href}#kernels`, label: "Aster GPU study" },
  },
  {
    label: "Data + Retrieval",
    skills: ["Apache Spark", "Pandas", "DuckDB", "Redis", "PostgreSQL", "pgvector"],
    concepts: ["Query Optimization"],
    additional: ["PyArrow", "Parquet", "Embeddings", "Vector & Hybrid Search", "RAG"],
    example: { href: site.links.fdre, label: "SEC filing search" },
  },
  {
    label: "Machine Learning",
    skills: ["PyTorch", "Hugging Face Transformers", "JAX", "scikit-learn", "NumPy", "SciPy", "LightGBM", "XGBoost"],
    additional: ["LLM Evaluation", "Activation Probing", "Walk-Forward Validation", "Backtesting"],
    example: { href: studyLinks.quantiv.href, label: "Quantiv forecasts" },
  },
  {
    label: "Web + Tools",
    skills: ["FastAPI", "React", "Next.js", "Flask", "Git", "Supabase", "pytest", "CI/CD Pipelines", "MCP"],
    example: { href: site.links.fdreRepo, label: "FDRE source" },
  },
];

const skillCount = skillGroups.reduce(
  (total, { skills, concepts = [], additional = [] }) => total + skills.length + concepts.length + additional.length, 0,
);

const shortLabels: Record<string, string> = {
  "AWS (Lambda, S3, EC2, CDK)": "AWS",
  "Hugging Face Transformers": "Transformers",
};

const sprite = mediaUrl("/images/skills.svg");
const skillLogos: Record<string, string> = {
  Python: "python",
  "C++": "cplusplus",
  TypeScript: "typescript",
  Java: "java",
  Go: "go",
  JavaScript: "javascript",
  C: "c",
  Bash: "bash",
  MLflow: "mlflow",
  "Apache Spark": "apachespark",
  Kubernetes: "kubernetes",
  PyTorch: "pytorch",
  "Hugging Face Transformers": "huggingface",
  JAX: "jax",
  CUDA: "nvidia",
  "scikit-learn": "scikitlearn",
  NumPy: "numpy",
  SciPy: "scipy",
  LightGBM: "lightgbm",
  XGBoost: "xgboost",
  Pandas: "pandas",
  FastAPI: "fastapi",
  PostgreSQL: "postgresql",
  Redis: "redis",
  DuckDB: "duckdb",
  Flask: "flask",
  Supabase: "supabase",
  Linux: "linux",
  Docker: "docker",
  "AWS (Lambda, S3, EC2, CDK)": "amazonwebservices",
  React: "react",
  "Next.js": "nextjs",
  Git: "git",
  "CI/CD Pipelines": "githubactions",
  MCP: "mcp",
  pytest: "pytest",
};

export function Skills() {
  const root = useRef<HTMLElement>(null);
  const nearby = useFullPreview(root);
  const [expanded, setExpanded] = useState(false);
  return (
    <section
      ref={root}
      className="narrative-section skills-section"
      id="skills"
      data-scroll-section
      data-scroll-label="SKILLS"
    >
      <div className="reading-column">
        <header className="skills-heading">
          <h2 className="section-kicker">Skills</h2>
          <button type="button" aria-controls="skill-groups" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show fewer" : `Show all ${skillCount}`}<ChevronDown size={14} aria-hidden />
          </button>
        </header>
        <div className="skills-field" id="skill-groups">
          {skillGroups.map(({ label, skills, concepts, additional, example }) => (
            <div className="skill-row" key={label}>
              <h3 className="skill-group-label">{label}</h3>
              <div className="skill-items">
                {skills.map(skill => (
                  <span className="skill-item" key={skill}>
                    {skill === "SQL" && <Database className="skill-logo" strokeWidth={1.75} aria-hidden />}
                    {skill === "pgvector" && <ChartScatter className="skill-logo" aria-hidden />}
                    {skillLogos[skill] && (
                      <span className="skill-logo" aria-hidden="true">
                        {nearby
                          ? <svg><use href={`${sprite}#${skillLogos[skill]}`} /></svg>
                          : <noscript><svg><use href={`${sprite}#${skillLogos[skill]}`} /></svg></noscript>}
                      </span>
                    )}
                    <span title={shortLabels[skill] && !expanded ? skill : undefined}>
                      {expanded ? skill : shortLabels[skill] ?? skill}
                    </span>
                  </span>
                ))}
                {concepts && (
                  <span className="skill-concepts">
                    {concepts.map(skill => <span className="skill-item" key={skill}>{skill}</span>)}
                  </span>
                )}
                {additional?.map(skill => <span className="skill-item skill-extra" hidden={!expanded} key={skill}>{skill}</span>)}
              </div>
              <a className="skill-example" href={example.href} target="_blank" rel="noopener noreferrer">
                {example.label}<ArrowUpRight />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
