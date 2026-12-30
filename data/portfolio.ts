import { site } from "@/lib/site";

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

type ProjectLink = { href: string; label: string };

export type FeaturedProject = {
  name: string;
  eyebrow: string;
  date: string;
  summary: string;
  highlight: string;
  detailsLabel: string;
  details: string[];
  metrics: FeaturedMetric[];
  stack: string;
  action: ProjectLink;
  sources?: ProjectLink[];
  demo: "amazon" | "revision-index" | "quantiv" | "fdre" | "mlflow" | "embers";
};

export const studyLinks = {
  revision: { href: "/projects/revision-index", label: "Inspect a missing result" },
  mlflow: { href: "/projects/mlflow", label: "Run the comparison" },
  aster: { href: "/projects/aster", label: "Compare CPU and GPU" },
  quantiv: { href: "/projects/quantiv", label: "Compare forecast errors" },
};

export const featuredProjects: FeaturedProject[] = [
  {
    name: "Amazon",
    eyebrow: "Software Development Engineer Intern",
    date: "Jun–Aug 2026",
    summary:
      "I built a service that lets Amazon forecasting teams trace a model’s outputs to the configurations that use them. In surveys, teams reported spending about 90% less time comparing dependencies.",
    highlight:
      "I designed versioned REST APIs for a web client used by engineers and researchers. I also built a shared Python library so more than 100 repositories could load forecasting configurations the same way.",
    detailsLabel: "Implementation",
    details: [
      "I wrote unit and integration tests, deployed the backend to AWS Lambda and S3 with TypeScript and AWS CDK, and led the rollout and developer documentation.",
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
    action: { href: "#work", label: "Try a configuration change" },
    demo: "amazon",
  },
  {
    name: "Quantiv",
    eyebrow: "Founder & Lead Engineer, Earnings Forecasting",
    date: "Jul 2025 – Present",
    summary:
      "I built an earnings calendar where readers can look up a stock, see the forecast saved before its earnings report and compare it with the actual price move.",
    highlight:
      "I kept forecasts available during API outages by publishing a verified snapshot each night. For live quotes, I used Redis leases so a worker that loses ownership can’t overwrite prices or advance the ingestion checkpoint.",
    detailsLabel: "Release checks and model evaluation",
    details: [
      "Before publishing, a Python job checks the uploaded files and compares the calendar with the company pages. If a check fails, Next.js keeps serving the previous release.",
      "I trained LightGBM models for 25 forecast horizons. In an exploratory comparison of 130,236 matched forecasts across 7,592 earnings events, mean absolute error was 4.62% lower than calibrated baselines.",
      "The original baselines used options prices or past earnings moves. After seeing the initial results, I fitted a separate multiplier for each baseline and forecast horizon using earlier outcomes. That narrowed the model’s lead from 17.7% to 4.62% on the same forecasts.",
      "Before Broadcom reported on December 9, 2026, Quantiv estimated a 7.2% move in either direction. Options prices implied 12.8%. The stock rose 2.0%.",
    ],
    metrics: [
      {
        value: "120k+",
        label: "earnings records",
        count: { from: 0, to: 120, suffix: "k+", durationMs: 2000 },
      },
      {
        value: "10k+",
        label: "searchable tickers",
        count: { from: 0, to: 10, suffix: "k+", durationMs: 1800 },
      },
      {
        value: "250+",
        label: "monthly active users",
        count: { from: 0, to: 250, suffix: "+", durationMs: 1900 },
      },
    ],
    stack: "Next.js, TypeScript, Python, LightGBM, DuckDB, Parquet, PostgreSQL, Redis, FastAPI",
    action: studyLinks.quantiv,
    sources: [
      { href: site.links.quantiv, label: "Open Quantiv" },
      { href: site.links.quantivValidation, label: "Check past forecasts" },
      { href: site.links.quantivRepo, label: "Source code" },
      { href: `${site.links.quantivRepo}/blob/0ad8387605860ae1697853f6c21c28020e627d53/docs/ARCHITECTURE.md`, label: "How releases work" },
    ],
    demo: "quantiv",
  },
  {
    name: "Financial Document Retrieval Engine",
    eyebrow: "AI search for SEC filings",
    date: "Jun 2026 – Present",
    summary:
      "I built FDRE so readers can ask questions about SEC filings, follow each quotation to its source and compare annual reports. A date filter keeps filings published later out of historical searches.",
    highlight:
      "I combined keyword and vector search in a FastAPI service. It checks quoted passages against the filing before caching an answer and declines questions it can’t support.",
    detailsLabel: "Retrieval and code",
    details: [
      "On the September 2026 snapshot of 3.04 million passages, half-precision vectors reduced PostgreSQL storage from about 15 GB to 11 GB. HNSW returned the same top ten passages as exact search on all ten company-specific test queries.",
      "The engine identified 277 rewritten passages between Apple’s 2024 and 2025 annual reports. The demo highlights one change to the iPhone lineup.",
    ],
    metrics: [
      {
        value: "3.24M",
        label: "searchable passages",
        count: { from: 0, to: 3.24, decimals: 2, suffix: "M", durationMs: 2000 },
      },
      {
        value: "13,525",
        label: "SEC filings",
        count: { from: 0, to: 13525, thousands: true, durationMs: 2000 },
      },
      {
        value: "75+",
        label: "monthly active users",
        count: { from: 0, to: 75, suffix: "+", durationMs: 1800 },
      },
    ],
    stack: "Python, FastAPI, PostgreSQL, pgvector, Next.js",
    action: { href: site.links.fdre, label: "Search filings" },
    sources: [
      { href: site.links.fdreRepo, label: "Source code" },
      { href: `${site.links.fdreRepo}/blob/6904fd7751f1cc1724fac78a2a2a3c14107598e3/docs/evaluations/eval_results.md`, label: "Search benchmarks" },
    ],
    demo: "fdre",
  },
  {
    name: "Revision Index",
    eyebrow: "Developer tools for search debugging",
    date: "2026",
    summary:
      "I built a Python API and command-line tool to explain why a search result went missing. A Rust index replays each query against the document versions available at the time.",
    highlight:
      "I delayed 52 embeddings in a replay of 30 documentation searches. Faiss found all 150 exact matches among searchable documents, yet 19 questions lost at least one published result. The replay traced all 35 misses to the delayed batch.",
    detailsLabel: "How the replay works",
    details: [
      "The Python audit checks each result’s ID and revision against both rankings. That separates delays in the embedding pipeline from errors during search.",
      "I also tested how to prioritize delayed embeddings across six release transitions. Priorities learned from past searches helped most when questions repeated.",
    ],
    metrics: [
      { value: "7", label: "releases" },
      { value: "150/150", label: "searchable hits" },
      { value: "115/150", label: "published hits" },
    ],
    stack: "Rust, Python, Faiss, MiniLM",
    action: studyLinks.revision,
    sources: [
      { href: site.links.revision, label: "Source code" },
      { href: `${site.links.replay}/FAISS.md`, label: "Replay results" },
    ],
    demo: "revision-index",
  },
  {
    name: "MLflow Trace Archival Benchmark",
    eyebrow: "Database performance and error recovery",
    date: "Nov 2026 – Present",
    summary:
      "I investigated two ways MLflow could stall while handling AI application traces. One slow query delayed archival. One damaged file blocked an entire batch of downloads.",
    highlight:
      "In a queue of one million synthetic traces, the oldest 95% of eligible traces were already archived. Checking the first 200 candidates before switching to a bulk query cut median search time from 1.32 seconds to 285 milliseconds. Both queries returned the same 100 traces in the same order.",
    detailsLabel: "Method and sources",
    details: [
      "The animation runs at one-eighth speed using median times from six runs. The lookup paths and timing of the initial check are illustrative. Drag the slider to compare trace IDs.",
      "In two smaller queues of 100,000 traces, the same 95% archive rate produced opposite results. My query won when the oldest traces were archived first. The original query won when archived traces were scattered.",
      "With one unreadable file in a batch of ten, MLflow downloaded the entire batch eight times and returned nothing. My prototype returned nine traces immediately and retried just the damaged file, cutting downloads from 80 to 17.",
      "I also proposed saving both archive tags together. That cut median time to archive a batch by 4.7–11.5% across four PostgreSQL test systems.",
    ],
    metrics: [
      { value: "1M", label: "traces tested" },
      { value: "95%", label: "of eligible traces already archived" },
      { value: "100", label: "traces per batch" },
    ],
    stack: "Python, PostgreSQL, MLflow, S3",
    action: studyLinks.mlflow,
    sources: [
      { href: "/media/research/mlflow-query-latency.png", label: "View timing chart" },
      { href: site.links.mlflowPlans, label: "Compare query plans" },
      { href: site.links.mlflowRetries, label: "Read the retry study" },
      { href: site.links.mlflowRepo, label: "Benchmark code" },
      { href: "https://github.com/mlflow/mlflow/pull/28241", label: "Proposed MLflow change" },
    ],
    demo: "mlflow",
  },
  {
    name: "Embers",
    eyebrow: "Computer Vision for Property Insurance",
    date: "LA Hacks, Apr 2025",
    summary:
      "Co-led a four-person team at LA Hacks that turned 30-second home videos into photo inventories for insurance claims. Each entry includes an item image and an estimated replacement cost.",
    highlight:
      "Placed Top 5 of 172 teams and won the Google Gemini and Financial Tech prizes at LA Hacks 2025.",
    detailsLabel: "How we built it",
    details: [
      "The camera sees the same fridge in dozens of frames. YOLO tracks it under one ID, and Embers saves the clearest snapshot to Supabase. Gemini estimates the replacement cost, and Whisper lets homeowners search the inventory by voice.",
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
    action: { href: "https://devpost.com/software/insurefire", label: "View project" },
    sources: [
      { href: "https://github.com/kenchengkc/embers", label: "Source code" },
    ],
    demo: "embers",
  },
];

type OtherWork = {
  title: string;
  meta: string;
  date?: string;
  detail: string;
  href?: string;
  award?: { distinction: string; organization: string; year: string; highlight?: string };
};

export const otherWork: OtherWork[] = [
  {
    title: "Creative Machines Lab",
    meta: "Undergraduate Deep Learning Researcher at Columbia",
    date: "Sep 2026 – Present",
    detail: "I’m building a deception detector for language models. I replay the same two replies through Llama and Qwen, changing one fact in the record. The detector reads the model’s internal signals at the final token. If it follows the evidence, it should switch which reply it flags. Across 24 scenarios, a classifier that read the record and reply switched correctly more often. It led by 7.6 percentage points on Llama replies and 22.8 points on Qwen replies.",
  },
  {
    title: "Wasserstein Regimes",
    meta: "Optimal Transport for Market Regime Clustering & Risk Forecasting",
    date: "Sep 2026 – Present",
    detail: "Two periods can have similar volatility and very different losses. I used Wasserstein distance to compare distributions of returns across five exchange-traded funds. The scenario report finds similar historical periods and shows which holdings drove a portfolio’s losses. An exploratory study of 600 five-session forecasts did not demonstrate an advantage over four simpler baselines.",
    href: "https://wasserstein-regimes.vercel.app",
  },
  {
    title: "Aster",
    meta: "Parallel Hyperparameter Tuning for Noisy Simulations",
    date: "Sep 2026 – Present",
    detail: "A simulation can look promising by chance. I built Aster to test settings in parallel on the same random samples, drop weaker candidates early and check the winner on fresh samples. In one synthetic experiment with 16 candidates, Aster picked the same winner as a full search in 72 evaluations, down from 432.",
    href: site.links.aster,
  },
  {
    title: "GC-INF Traffic Forecasting",
    meta: "Sole author, IEEE Intelligent Transportation Systems Conference",
    date: "2023",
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
    meta: "Formula 1 Aerodynamics with CFD and Neural Surrogates",
    award: { distinction: "Gold Medal", organization: "Canada-Wide Science Fair", year: "2022" },
    detail: "I used airflow simulations and a neural network to study how rear-wing shape affects drag on a Formula 1 model. At 33 m/s, the optimized wing reduced the simulated drag coefficient from 0.9865 to 0.5619 compared with the model without a rear wing.",
  },
  {
    title: "Capacitated Vehicle Routing Problem Solver",
    meta: "",
    award: { distinction: "Best Paper", organization: "University of Florida Student Science Training Program", year: "2023" },
    detail: "Each customer needs one delivery, and every truck has a load limit. My C++ solver uses machine learning to guide column generation, choosing which routes to consider next. It cut runtime by 15% on benchmarks I ran with Slurm. I built a JavaFX viewer to inspect each route.",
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
      caption: "Model architecture (Figure 5)",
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
      caption: "Airfoil pressure field in ANSYS",
      label: "Need for Speed airfoil pressure field",
    },
  },
] as const;
