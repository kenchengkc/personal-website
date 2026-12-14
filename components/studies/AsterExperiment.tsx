"use client";

import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import styles from "./aster-experiment.module.css";

// Full workflow medians and separate Nsight diagnostics from the A100 study.
// https://aster-hpo.vercel.app/evidence/cuda-launch-2026-11-04/report.txt
const workloads = {
  small: {
    training: 128, evaluation: 2048,
    cpuSeconds: [1.032, 0.742], cudaSeconds: [4.625, 0.923],
    launches: [10985, 361],
  },
  larger: {
    training: 4096, evaluation: 32768,
    cpuSeconds: [16.720, 8.865], cudaSeconds: [5.264, 3.604],
    launches: [11126, 5174],
  },
} as const;

const cpuLabels = ["1 CPU worker", "4 CPU workers"];
const gpuLabels = ["Eager CUDA", "Optimized CUDA"];
const count = new Intl.NumberFormat("en-US");

export function AsterExperiment() {
  const [hash, setHash] = useStudyHash();
  const small = hash === "small" || hash === "small/kernels";
  const kernels = hash === "kernels" || hash === "small/kernels";
  const run = small ? workloads.small : workloads.larger;
  const [before, after] = run.launches;
  const reduction = ((1 - after / before) * 100).toFixed(1);
  const maximum = kernels ? 12000 : small ? 5 : 20;

  function select(useSmall: boolean, showKernels: boolean) {
    setHash([useSmall && "small", showKernels && "kernels"].filter(Boolean).join("/"));
  }

  function row(label: string, value: number, gpu: boolean) {
    return <div className={styles.row} key={label} data-gpu={gpu}>
      <dt>{label}</dt>
      <dd className={styles.grid} aria-hidden="true">
        <span style={{ width: `${100 * value / maximum}%` }} />
      </dd>
      <dd className={styles.result}>{kernels ? count.format(value) : `${value.toFixed(3)} s`}</dd>
    </div>;
  }

  return <>
    <div className={styles.panel}>
      <div className={styles.controls}>
        <StudyToggle label="Measure" options={["Workflow time", "Kernel launches"]}
          selected={kernels ? 1 : 0} onChange={index => select(small, index === 1)} />
        <div className={styles.workload}>
          <StudyToggle label="Workload" options={["Small", "Larger"]}
            selected={small ? 0 : 1} onChange={index => select(index === 0, kernels)} />
        </div>
      </div>
      <figure className={styles.figure}>
        <div className={styles.paths}>
          {count.format(run.training)} training paths · {count.format(run.evaluation)} evaluation paths
        </div>
        <dl className={styles.plot}>
          {!kernels && cpuLabels.map((label, i) => row(label, run.cpuSeconds[i], false))}
          {gpuLabels.map((label, i) => row(label, kernels ? run.launches[i] : run.cudaSeconds[i], true))}
        </dl>
        <div className={styles.ticks} aria-hidden="true">
          <div>{[0, 1, 2, 3, 4, 5].map(i => {
            const tick = i * maximum / 5;
            return <span key={i}>{kernels && tick ? `${tick / 1000}k` : tick}</span>;
          })}</div>
        </div>
        <figcaption>
          {kernels ? "Kernel launches in one profiling run after warmup" : "Median time for search and independent checks (seconds)"}
        </figcaption>
      </figure>
      <div className={styles.note}>
        {kernels ? "NVIDIA Nsight Systems · One objective, width 8" : "Three seeds · Four candidates · Four replications each"} · A100 PCIe 40 GB
      </div>
    </div>
    {kernels ? (
      <StudyFinding title={`${reduction}% fewer kernel launches.`}>
        {small
          ? "I fused the training steps into four kernels per epoch. Even with fewer launches, four CPU workers finish the full small workflow faster."
          : "I kept the larger gradient calculations in cuBLAS. This separate profiling run counts GPU operations. Use workflow time to compare elapsed seconds."}
      </StudyFinding>
    ) : (
      <StudyFinding title={small ? "Four CPU workers finish first." : "The GPU wins on the larger workload."}>
        {small
          ? "Optimized CUDA took 0.923 seconds, compared with 0.742 seconds on four CPU workers. At this size, the GPU’s advantage in parallel work doesn’t cover the overhead."
          : "With 32,768 evaluation paths, optimized CUDA finished in 3.604 seconds. The comparison includes data transfers, training, evaluation and three independent checks of the winner."}
      </StudyFinding>
    )}
  </>;
}
