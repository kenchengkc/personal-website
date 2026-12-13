import Image from "next/image";
import { Database } from "lucide-react";

const skillGroups = [
  {
    label: "Languages",
    skills: ["Python", "SQL", "C++", "TypeScript", "Java", "Go", "JavaScript", "C", "Bash"],
  },
  {
    label: "ML Infrastructure",
    skills: [
      "MLflow",
      "CUDA",
      "Batch Inference",
      "LLM Tracing",
      "Inference Optimization",
      "GPU Profiling",
      "Kernel Fusion",
    ],
  },
  {
    label: "Data Engineering",
    skills: [
      "Apache Spark",
      "DuckDB",
      "PostgreSQL",
      "PyArrow",
      "Parquet",
      "pgvector",
      "Redis",
      "Query Optimization",
    ],
  },
  {
    label: "Machine Learning",
    skills: [
      "PyTorch",
      "Hugging Face Transformers",
      "JAX",
      "scikit-learn",
      "NumPy",
      "Pandas",
      "SciPy",
      "LightGBM",
      "XGBoost",
      "Feature Engineering",
      "Computer Vision",
      "Walk-Forward Validation",
      "Backtesting",
    ],
  },
  {
    label: "LLMs + Retrieval",
    skills: [
      "LLM Evaluation",
      "Vector Search",
      "Retrieval-Augmented Generation",
      "Hybrid Search",
      "Embeddings",
      "Activation Probing",
      "Tool Calling",
      "Model Context Protocol (MCP)",
    ],
  },
  {
    label: "Systems + Cloud",
    skills: [
      "AWS (Lambda, S3, EC2, CDK)",
      "Kubernetes",
      "Docker",
      "Linux",
      "Terraform",
      "Distributed Systems",
    ],
  },
  {
    label: "Web + Tools",
    skills: ["FastAPI", "React", "Next.js", "Flask", "Supabase", "Git", "pytest", "CI/CD (GitHub Actions)"],
  },
] as const;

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
  CUDA: "nvidia",
  "scikit-learn": "scikitlearn",
  NumPy: "numpy",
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
  "CI/CD (GitHub Actions)": "githubactions",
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
              <div className="skill-items">
                {group.skills.map((skill) => (
                  <span className="skill-item" key={skill}>
                    {skill === "SQL" && <Database className="skill-logo" size={20} strokeWidth={1.75} aria-hidden="true" />}
                    {skillLogos[skill] && <Image
                      className="skill-logo"
                      src={`/images/skills/${skillLogos[skill]}.svg`}
                      alt=""
                      aria-hidden="true"
                      width={20}
                      height={20}
                    />}
                    <span>{skill}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
