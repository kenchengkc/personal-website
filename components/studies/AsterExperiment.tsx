"use client";

import { Cpu } from "lucide-react";
import { BarComparison, Comparison, InspectedRun } from "./Comparison";
import { StudyFinding, StudyToggle, useStudyHash } from "./StudyControls";
import { asterRuns } from "./study-runs";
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

function launchReduction([before, after]: readonly [number, number]) {
  return ((1 - after / before) * 100).toFixed(1);
}

export function AsterExperiment() {
  const [hash, setHash] = useStudyHash();
  const { kernels, runs, overview } = asterRuns(hash);
  const selected = runs.findIndex(run => run.hash === hash);
  if (selected < 0) return <>
    <Comparison title="Two simulation sizes" icon={Cpu}
      controls={<StudyToggle label="Measurement" options={["Total time", "GPU launches"]}
        selected={kernels ? 1 : 0} onChange={index => setHash(index ? "compare/kernels" : "")} />}
      note={kernels
        ? "GPU operations from a separate profiling run. Both charts use the same scale."
        : "Median end-to-end time. Each workload has its own scale."}
      verified annotation="Fixed random inputs">
      {runs.map(({ title, hash }, index) => {
        const size = index === 0 ? workloads.small : workloads.larger;
        const cpu = size.cpuSeconds[1];
        const gpu = size.cudaSeconds[1];
        return <BarComparison key={title} title={title} runHash={hash}
          subtitle={`${count.format(size.training)} training paths · ${count.format(size.evaluation)} evaluation paths`}
          labels={[kernels ? gpuLabels[0] : cpuLabels[1], gpuLabels[1]]}
          values={kernels ? size.launches : [cpu, gpu]}
          maximum={kernels ? Math.max(...workloads.small.launches, ...workloads.larger.launches) : undefined}
          format={kernels ? count.format : value => `${value.toFixed(3)} s`}
          winner={kernels ? "Optimized" : cpu < gpu ? "CPU" : "GPU"}
          difference={kernels ? `${launchReduction(size.launches)}% fewer launches` : undefined} />;
      })}
    </Comparison>
    {kernels ? <StudyFinding title="What a launch costs">
      Each launch asks the GPU to run a piece of code. The optimized version needs fewer launches at both sizes.
      Even a 96.7% reduction on the small workload leaves the CPU faster overall.
    </StudyFinding> : <StudyFinding title="Why size matters">
      The smaller simulation finishes 181 ms sooner on the CPU. With 32,768 paths to evaluate,
      the GPU can do enough work in parallel to save 5.261 seconds.
    </StudyFinding>}
  </>;

  const small = selected === 0;
  const run = small ? workloads.small : workloads.larger;
  const reduction = launchReduction(run.launches);
  const maximum = kernels ? 12000 : small ? 5 : 20;

  function row(label: string, value: number, gpu: boolean) {
    return <div className={styles.row} key={label} data-gpu={gpu}>
      <dt>{label}</dt>
      <dd className={styles.grid} aria-hidden="true">
        <span style={{ width: `${100 * value / maximum}%` }} />
      </dd>
      <dd className={styles.result}>{kernels ? count.format(value) : `${value.toFixed(3)} s`}</dd>
    </div>;
  }

  return <InspectedRun backHash={overview}>
    <div className={styles.panel}>
      <div className={styles.controls}>
        <StudyToggle label="Measure" options={["Workflow time", "Kernel launches"]}
          selected={kernels ? 1 : 0} onChange={index => setHash(asterRuns(index ? "kernels" : "").runs[selected].hash)} />
        <div className={styles.workload}>
          <StudyToggle label="Workload" options={["Small", "Larger"]}
            selected={selected} onChange={index => setHash(runs[index].hash)} />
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
        {kernels
          ? "Profiled with NVIDIA Nsight Systems on an A100 PCIe 40 GB (one objective, width 8)."
          : "Three seeds, four candidates and four replications each on an A100 PCIe 40 GB."}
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
  </InspectedRun>;
}
