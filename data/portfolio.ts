export type MetricCount = {
  from: number;
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  thousands?: boolean;
  durationMs?: number;
};

export type FeaturedMetric = {
  value: string;
  label: string;
  count?: MetricCount;
  award?: boolean;
};

export type FeaturedProject = {
  name: string;
  eyebrow: string;
  date: string;
  summary: string;
  details?: string[];
  metrics: FeaturedMetric[];
  stack: string;
  links?: { href: string; label: string }[];
  demo: "amazon" | "quantiv" | "fdre" | "mlflow" | "embers";
};

export const featuredProjects: FeaturedProject[] = [
  {
    name: "Amazon",
    eyebrow: "Software Development Engineer Intern",
    date: "Jun–Aug 2026",
    summary:
      "Built a Python service on AWS Lambda and S3 that traces forecasting model outputs to the configurations that depend on them. In user surveys, Amazon forecasting teams reported spending about 90% less time comparing model dependencies.",
    details: [
      "Connected a shared Python layer to internal data-library APIs so repositories across Amazon’s supply-chain forecasting pipelines loaded configuration the same way. Led testing, rollout, and developer documentation.",
      "Designed versioned REST endpoints so internal users could access forecasting data through a web client. Wrote unit and integration tests and deployed the backend with TypeScript and AWS CDK.",
    ],
    metrics: [
      {
        value: "100+",
        label: "repositories",
        count: { from: 0, to: 100, suffix: "+", durationMs: 1700 },
      },
      {
        value: "20+",
        label: "forecasting pipelines",
        count: { from: 0, to: 20, suffix: "+", durationMs: 1700 },
      },
      {
        value: "30+",
        label: "internal users",
        count: { from: 0, to: 30, suffix: "+", durationMs: 1900 },
      },
    ],
    stack: "Python, TypeScript, AWS Lambda, S3, CDK",
    demo: "amazon",
  },
  {
    name: "Quantiv",
    eyebrow: "Founder & Lead Engineer · Earnings Forecasting",
    date: "Jul 2025 – Present",
    summary:
      "Launched an open-source earnings platform used by 250+ people each month. Investors can track upcoming reports and compare the price move options markets expect with what actually happened after past earnings.",
    details: [
      "Computed forecasts nightly with DuckDB and Parquet so published results stay available when the prediction service is offline. Release checks keep the calendar and ticker pages on the last consistent version if an update fails.",
      "Coordinated live quote updates with Redis leases. Tested that a worker that lost its lease could neither publish prices nor advance the ingestion checkpoint during failover.",
      "Trained six LightGBM models to forecast price moves and their ranges. On chronological development holdouts, weighted mean absolute error was 31% lower than the options-implied baseline.",
    ],
    metrics: [
      {
        value: "120k+",
        label: "earnings records",
        count: { from: 0, to: 120, suffix: "k+", durationMs: 2000 },
      },
      {
        value: "10k+",
        label: "ticker identities",
        count: { from: 0, to: 10, suffix: "k+", durationMs: 1800 },
      },
      {
        value: "250+",
        label: "monthly active users",
        count: { from: 0, to: 250, suffix: "+", durationMs: 1900 },
      },
    ],
    stack: "Next.js, TypeScript, Python, LightGBM, DuckDB, Parquet, PostgreSQL, Redis, FastAPI",
    links: [{ href: "https://usequantiv.com", label: "Open Quantiv" }],
    demo: "quantiv",
  },
  {
    name: "Financial Document Retrieval Engine",
    eyebrow: "SEC Filing Search · Vector Databases & Citation Verification",
    date: "Jun 2026 – Present",
    summary:
      "Built an open-source search engine that answers questions with passages from SEC filings. Its 75+ monthly active users can inspect each citation and limit results to filings available on a given date. The engine withholds answers when it cannot find supporting evidence.",
    details: [
      "Stored 3.04 million passage embeddings at half precision in PostgreSQL, reducing storage by 27%, from 15 GB to 11 GB. On 10 company-filtered benchmark queries, the pgvector index returned the same top 10 results as exact search.",
      "Searching multiple versions of each question raised Recall@5 from 0.152 to 0.212 on a 33-query benchmark. In a separate cross-company retrieval benchmark, batching embeddings and limiting the candidate pool cut 95th-percentile latency from about 59 seconds to 1.74 seconds.",
    ],
    metrics: [
      {
        value: "3.04M",
        label: "embedded passages",
        count: { from: 0, to: 3.04, decimals: 2, suffix: "M", durationMs: 2000 },
      },
      {
        value: "3,204",
        label: "SEC filings",
        count: { from: 0, to: 3204, thousands: true, durationMs: 2000 },
      },
      {
        value: "75+",
        label: "monthly active users",
        count: { from: 0, to: 75, suffix: "+", durationMs: 1800 },
      },
    ],
    stack: "Python, FastAPI, PostgreSQL, pgvector, Next.js",
    links: [
      { href: "https://thefdre.com", label: "Open Financial Document Retrieval Engine" },
      { href: "https://github.com/kenchengkc/the-financial-document-retrieval-engine", label: "Source" },
    ],
    demo: "fdre",
  },
  {
    name: "MLflow Trace Archival Benchmark",
    eyebrow: "Open-source database benchmark",
    date: "Nov 2026 – Present",
    summary:
      "A trace records the steps an AI application takes to handle a request. Both searches need the oldest 100 traces ready to archive. The clocks replay the median times from six PostgreSQL runs at one-eighth speed. The moving marks illustrate how each search worked. PostgreSQL recorded totals for each step.",
    details: [
      "The original search read trace headers from oldest to newest. For each header, it looked up the trace’s saved steps, called spans. With the oldest 95% of eligible traces already archived, it made 853,678 span lookups. Only 43,081 traces reached the archive tag checks.",
      "My search tried the oldest 200 matching headers first. None qualified. PostgreSQL then scanned the trace, span, and tag tables in bulk, matched their rows by trace ID, and picked the oldest 100 of the 36,191 eligible traces. That cut database page visits from 4,578,536 to 61,117, counting repeat visits. Median search time fell from 1.32 seconds to 285 milliseconds. Use the slider to compare the 100 returned IDs in order.",
      "I proposed saving the archive location and the trace’s archive status together. With MLflow’s default tags, the median time to archive a batch fell by 4.7–11.5% across four PostgreSQL test systems. When I forced a write to fail, the original trace stayed intact and the next attempt succeeded.",
    ],
    metrics: [
      { value: "1M", label: "traces tested" },
      { value: "95%", label: "of eligible traces already archived" },
      { value: "100", label: "traces per batch" },
    ],
    stack: "Python, PostgreSQL",
    links: [
      { href: "/media/research/mlflow-query-latency.png", label: "View timing chart" },
      { href: "https://kenchengkc.github.io/mlflow-trace-archive-bench/guides/strategy-study/#what-changed-at-one-million-traces", label: "Compare query plans" },
      { href: "https://github.com/kenchengkc/mlflow-trace-archive-bench", label: "Benchmark code" },
      { href: "https://github.com/mlflow/mlflow/pull/28241", label: "Proposed MLflow change" },
    ],
    demo: "mlflow",
  },
  {
    name: "Embers",
    eyebrow: "Computer Vision for Property Insurance",
    date: "Apr 2025 · LA Hacks",
    summary:
      "Co-led a four-person team at LA Hacks that turned 30-second home videos into photo inventories for insurance claims. Each entry includes an item image and an estimated replacement cost.",
    details: [
      "YOLOv11 tracks items across frames so a chair seen from several angles gets one inventory entry. The app saves item snapshots in Supabase, uses Gemini to estimate replacement costs, and lets homeowners search their inventory by voice with Whisper.",
      "Placed Top 5 of 172 teams and won the Google Gemini and Financial Tech prizes at LA Hacks 2025.",
    ],
    metrics: [
      {
        value: "Top 5",
        label: "of 172 teams",
        count: { from: 172, to: 5, prefix: "Top ", durationMs: 1900 },
        award: true,
      },
      {
        value: "4",
        label: "person team",
        count: { from: 0, to: 4, durationMs: 1800 },
      },
      {
        value: "2",
        label: "category prizes",
        count: { from: 0, to: 2, durationMs: 1500 },
        award: true,
      },
    ],
    stack: "Python, YOLOv11, Gemini, React, Flask, Supabase",
    links: [
      { href: "https://devpost.com/software/insurefire", label: "View project" },
      { href: "https://github.com/kenchengkc/embers", label: "Source" },
    ],
    demo: "embers",
  },
];

type OtherWork = {
  title: string;
  meta: string;
  detail: string;
  href?: string;
  award?: { distinction: string; organization: string; year: string; highlight?: string };
};

export const otherWork: OtherWork[] = [
  {
    title: "Creative Machines Lab",
    meta: "Columbia · Undergraduate Deep Learning Researcher · Sep 2026 – Present",
    detail: "I’m training a deception detector for language models. Using PyTorch and Hugging Face Transformers, I paired Llama and Qwen runs with independent factual checks to test whether the models could recall facts they had omitted. I indexed where honest and misleading replies to the same prompt first diverged, token by token. That lets us test how early the detector can flag a partial answer. I’m using principal component analysis to study the models’ internal signals and investigating whether a shared classifier can detect misleading replies in new scenarios across models.",
  },
  {
    title: "Wasserstein Regimes",
    meta: "Optimal Transport for Market Regime Clustering & Risk Forecasting · Sep 2026 – Present",
    detail: "Built a NumPy research platform for Wasserstein and joint sliced-Wasserstein clustering across five exchange-traded funds, with chronological validation, robustness controls, frozen-model scoring, and resumable parallel experiments. An exploratory study of 600 five-session risk forecasts did not demonstrate an advantage over four simpler baselines.",
    href: "https://wasserstein-regimes.vercel.app",
  },
  {
    title: "Aster",
    meta: "Parallel Hyperparameter Tuning for Noisy Simulations · Sep 2026 – Present",
    detail: "Built an open-source Python prototype for tuning noisy simulations through parallel evaluation, adaptive replication, early stopping, and independent audits. In one 16-configuration synthetic experiment, it selected the same candidate as full-budget search using 72 rather than 432 search evaluations.",
    href: "https://aster-hpo.vercel.app",
  },
  {
    title: "GC-INF Traffic Forecasting",
    meta: "Sole-Author Publication · IEEE Intelligent Transportation Systems Conference, 2023",
    detail: "Built a PyTorch model to predict the share of traffic turning in each direction at an intersection. Chebyshev graph convolutions capture relationships across the road network, and the Informer’s ProbSparse attention learns patterns in traffic history. Compared GC-INF with four baselines at 15, 30, and 45 minutes on SUMO-simulated traffic. At 15 minutes, GC-INF reduced turning-ratio root mean square error by 24% versus STGCN. Served as a conference Session Chair and was a Team Canada finalist for the International Science and Engineering Fair (Top 30).",
    href: "https://ieeexplore.ieee.org/abstract/document/10422188",
  },
  {
    title: "USACO Platinum",
    meta: "",
    award: { distinction: "Platinum", organization: "USA Computing Olympiad", year: "2023", highlight: "Top 1% nationally" },
    detail: "Highest division of the USA Computing Olympiad, promoted from Gold with a 1000/1000 score.",
  },
  {
    title: "Need for Speed",
    meta: "Formula 1 Aerodynamics · CFD & Neural Surrogates",
    award: { distinction: "Gold Medal", organization: "Canada-Wide Science Fair", year: "2022" },
    detail: "Computational fluid dynamics and neural surrogate modeling for Formula 1 aerodynamics, achieving a 43% drag reduction.",
  },
  {
    title: "Capacitated Vehicle Routing Problem Solver",
    meta: "",
    award: { distinction: "Best Paper", organization: "University of Florida Student Science Training Program", year: "2023" },
    detail: "Used machine learning to guide column generation in a C++ vehicle routing solver, cutting runtime by 15%. Ran benchmark cases as Slurm batch jobs and built a JavaFX viewer to inspect each vehicle’s route and debug solver output.",
  },
];

export const publications = [
  {
    title:
      "GC-INF: A Novel Adaptive Traffic Control System using Machine Learning for Turning Ratio Predictions",
    venue: "IEEE Intelligent Transportation Systems Conference",
    date: "2023",
    citations: 1,
    authorship: "Sole Author",
    href:
      "https://ieeexplore.ieee.org/abstract/document/10422188",
    figure: {
      src: "/media/research/gcinf-model-architecture.png",
      width: 816,
      height: 528,
      alt: "Original GC-INF architecture: spatial and temporal inputs feed graph convolutional networks and Informer layers to predict traffic.",
      caption: "Figure 5 · Model architecture",
      label: "GC-INF model architecture",
    },
  },
  {
    title:
      "A Need For Speed: Enhancing F1 Race Cars with a Novel Computational Fluid Dynamics and Machine Learning Method",
    venue: "Highlights in Science, Engineering and Technology",
    date: "2023",
    citations: 2,
    authorship: null,
    href:
      "https://www.researchgate.net/publication/371141171_A_Need_For_Speed_Enhancing_F1_Race_Cars_with_a_Novel_Computational_Fluid_Dynamics_and_Machine_Learning_Method",
    figure: {
      src: "/media/research/f1-airfoil-pressure.png",
      width: 935,
      height: 707,
      alt: "Original ANSYS pressure contours around an airfoil cross-section, with a pressure legend in pascals and a length scale in metres.",
      caption: "ANSYS · Airfoil pressure field",
      label: "Need for Speed airfoil pressure field",
    },
  },
] as const;
