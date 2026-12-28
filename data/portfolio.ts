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
  demo: "amazon" | "quantiv" | "fdre" | "mlflow" | "embers";
};

export const studyLinks = {
  mlflow: { href: "/projects/mlflow", label: "Run the comparison" },
  aster: { href: "/projects/aster", label: "Compare CPU and GPU" },
  quantiv: { href: "/projects/quantiv", label: "Compare forecast errors" },
};

export const quantivReplay =
  "In an exploratory replay of 130,236 matched forecasts across 7,592 earnings events, my LightGBM models reduced mean absolute error by 17.70% against the original benchmarks and 4.62% after calibration.";

export const featuredProjects: FeaturedProject[] = [
  {
    name: "Amazon",
    eyebrow: "Software Development Engineer Intern",
    date: "Jun–Aug 2026",
    summary:
      "Built a Python service on AWS Lambda and S3 that traces forecasting model outputs to the configurations that depend on them. In user surveys, Amazon forecasting teams reported spending about 90% less time comparing model dependencies.",
    highlight:
      "Connected a shared Python layer to internal data-library APIs so repositories across Amazon’s supply-chain forecasting pipelines loaded configuration the same way. Led testing, rollout, and developer documentation.",
    detailsLabel: "Implementation",
    details: [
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
    action: { href: "#work", label: "Try a configuration change" },
    demo: "amazon",
  },
  {
    name: "Quantiv",
    eyebrow: "Founder & Lead Engineer, Earnings Forecasting",
    date: "Jul 2025 – Present",
    summary:
      "I built Quantiv to estimate how far a stock might move after earnings. It saves each forecast before the announcement so readers can check it against what happened.",
    highlight: quantivReplay,
    detailsLabel: "Method and sources",
    details: [
      "I trained models for 25 lead times. For each lead time, I calibrated the options and historical benchmarks separately using earlier earnings reports.",
      "Before Broadcom reported on December 9, 2026, Quantiv estimated a 7.2% move in either direction. Options prices implied 12.8%. The stock rose 2.0%.",
      "A nightly job checks that the calendar and company pages show the same forecasts before publishing them together. If a check fails, readers keep seeing the last verified release.",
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
    ],
    demo: "quantiv",
  },
  {
    name: "Financial Document Retrieval Engine",
    eyebrow: "SEC Filing Search & Comparison",
    date: "Jun 2026 – Present",
    summary:
      "I built a search engine for comparing SEC filings and checking answers against the original text. Pick a date to see only reports the SEC had accepted by then.",
    highlight:
      "The engine identified 277 rewritten passages between Apple’s 2024 and 2025 annual reports. The demo highlights one change to the iPhone lineup.",
    detailsLabel: "Retrieval and code",
    details: [
      "Company searches match both keywords and meaning. The engine checks every quote against the filing and withholds answers it can’t support.",
      "I switched to half-precision search vectors, shrinking the database from 15 GB to 11 GB. On ten company-specific queries, the index returned the same top ten passages as an exhaustive search.",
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
    ],
    demo: "fdre",
  },
  {
    name: "MLflow Trace Archival Benchmark",
    eyebrow: "Open-source database benchmark",
    date: "Nov 2026 – Present",
    summary:
      "A trace records the steps an AI application took to handle a request. I tested how MLflow finds traces to archive and recovers them when a file is damaged.",
    highlight:
      "With the oldest 95% of eligible traces already archived, the original search made 853,678 individual span lookups. When none of the first 200 candidates qualified, my query matched records across three tables in bulk. Both found the same 100 oldest eligible traces in order. Median search time fell from 1.32 seconds to 285 milliseconds.",
    detailsLabel: "Method and sources",
    details: [
      "The animation runs at one-eighth speed using median times from six runs. The lookup paths and timing of the initial check are illustrative. Drag the slider to compare trace IDs.",
      "In Retries, one unreadable file blocked a batch of ten. MLflow downloaded the entire batch eight times and returned nothing. My prototype returned nine traces immediately and retried just the damaged file, cutting downloads from 80 to 17.",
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
