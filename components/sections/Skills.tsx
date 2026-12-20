import { Database } from "lucide-react";
import { GitHubActivity } from "./GitHubActivity";

const skillGroups: { label: string; skills: string[]; compact?: boolean }[] = [
  {
    label: "Languages",
    skills: ["Python", "SQL", "C++", "TypeScript", "Java", "Go", "JavaScript", "C", "Bash"],
  },
  {
    label: "ML Infrastructure",
    skills: [
      "MLflow",
      "CUDA",
      "Kubernetes",
      "Docker",
      "AWS (Lambda, S3, EC2, CDK)",
      "Linux",
      "Terraform",
      "Distributed Systems",
      "Batch Inference",
      "LLM Tracing",
      "Inference Optimization",
      "GPU Profiling",
      "Kernel Fusion",
    ],
  },
  {
    label: "Data + Retrieval",
    skills: [
      "Apache Spark",
      "Pandas",
      "DuckDB",
      "PostgreSQL",
      "Redis",
      "PyArrow",
      "Parquet",
      "pgvector",
      "Query Optimization",
      "Feature Engineering",
      "Vector Search",
      "Hybrid Search",
      "Embeddings",
      "Retrieval-Augmented Generation",
    ],
  },
  {
    label: "Machine Learning",
    compact: true,
    skills: [
      "PyTorch",
      "Hugging Face Transformers",
      "JAX",
      "scikit-learn",
      "NumPy",
      "SciPy",
      "LightGBM",
      "XGBoost",
      "LLM Evaluation",
      "Activation Probing",
      "Computer Vision",
      "Walk-Forward Validation",
      "Backtesting",
    ],
  },
  {
    label: "Web + Tools",
    skills: [
      "FastAPI",
      "React",
      "Next.js",
      "Flask",
      "Supabase",
      "Git",
      "pytest",
      "CI/CD Pipelines",
      "MCP",
    ],
  },
];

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
  Terraform: "terraform",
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
  return (
    <section
      className="narrative-section skills-section"
      id="skills"
      data-scroll-section
      data-scroll-label="SKILLS"
    >
      <div className="reading-column">
        <h2 className="section-kicker">Skills</h2>
        <div className="skills-field">
          {skillGroups.map((group) => (
            <div className="skill-row" key={group.label}>
              <span className="skill-group-label">{group.label}</span>
              <div className="skill-items" data-compact={group.compact}>
                {group.skills.map((skill) => (
                  <span className="skill-item" key={skill}>
                    {skill === "SQL" && <Database className="skill-logo" size={20} strokeWidth={1.75} aria-hidden="true" />}
                    {skillLogos[skill] && (
                      <svg className="skill-logo" width="20" height="20" aria-hidden="true">
                        <use href={`/images/skills.svg#${skillLogos[skill]}`} />
                      </svg>
                    )}
                    <span>{skill}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <GitHubActivity />
      </div>
    </section>
  );
}
