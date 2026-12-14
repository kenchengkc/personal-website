// Both million-trace cases use the median of six PostgreSQL planning + execution times.
function traceId(suffix: string) {
  return `tr-${suffix.padStart(32, "0")}`;
}

// The 95%-archived fixture's ordered rows reproduce its recorded
// SHA-256: 4c70feab3649ff5cec8b4868f7ac892ca2764d7bee989ade618b532bb1d95a23.
// https://github.com/kenchengkc/mlflow-trace-archive-bench/blob/7e2808d2ff9b6bafe7eb901b7c57c97c261e0f8b/results/strategy-study/million-late.json.gz
const traceIdSuffixes = [
  "10d87", "10d88", "10d79", "10d7a", "10d7b", "10d7c", "10d7d", "10d7e", "10d7f", "10d80",
  "10d71", "10d75", "10d78", "10d69", "10d6a", "10d6b", "10d6d", "10d6e", "10d6f", "10d70",
  "10d61", "10d64", "10d65", "10d66", "10d68", "10d59", "10d5b", "10d5c", "10d5d", "10d5e",
  "10d5f", "10d60", "10d52", "10d54", "10d55", "10d57", "10d58", "10d49", "10d4a", "10d4c",
  "10d4e", "10d4f", "10d41", "10d42", "10d43", "10d44", "10d45", "10d46", "10d47", "10d48",
  "10d39", "10d3a", "10d3b", "10d3c", "10d3e", "10d3f", "10d31", "10d32", "10d36", "10d37",
  "10d38", "10d29", "10d2b", "10d2c", "10d2d", "10d2e", "10d30", "10d21", "10d22", "10d23",
  "10d24", "10d25", "10d27", "10d28", "10d1a", "10d1b", "10d1c", "10d1d", "10d20", "10d11",
  "10d12", "10d13", "10d16", "10d18", "10d0a", "10d0b", "10d0e", "10d0f", "10d10", "10d01",
  "10d02", "10d03", "10d05", "10d06", "10d07", "10d08", "10cf9", "10cfa", "10cfb", "10cfd",
];

export const mlflowBenchmark = {
  originalMs: 1315.5025,
  fasterMs: 284.592,
  // EXPLAIN reports totals for each operation, without per-row timestamps.
  // Page accesses include repeat visits to the same PostgreSQL buffer.
  originalScan: { spanLookups: 853_678, pageAccesses: 4_578_536 },
  fasterScan: { probeHeaders: 200, probeMatches: 0, eligibleRows: 36_191, pageAccesses: 61_117 },
  traceIds: traceIdSuffixes.map(traceId),
};

// Fresh queue, ordered result SHA-256: 58806c8c9e08042d160e6ee67505cedc1c1f8a8cddf67af41a377d2339a99934.
// https://github.com/kenchengkc/mlflow-trace-archive-bench/blob/7e2808d2ff9b6bafe7eb901b7c57c97c261e0f8b/results/strategy-study/million-start.json.gz
export const freshMlflowBenchmark = {
  originalMs: 1.2445,
  probeMs: 27.9465,
  originalScan: { spanLookups: 129, pageAccesses: 1_293 },
  probeScan: { probeHeaders: 200, probeMatches: 159, pageAccesses: 1_595 },
  traceIds: [
    "f4239", "f423a", "f423b", "f423c", "f423d", "f423e", "f423f", "f4240", "f4231", "f4232",
    "f4233", "f4235", "f4237", "f4238", "f4229", "f422a", "f422c", "f422d", "f422f", "f4221",
    "f4223", "f4224", "f4225", "f4226", "f4228", "f4219", "f421c", "f421d", "f421e", "f4211",
    "f4212", "f4213", "f4214", "f4216", "f4217", "f4218", "f4209", "f420a", "f420b", "f420c",
    "f420f", "f4210", "f4201", "f4202", "f4204", "f4205", "f4206", "f4207", "f41f9", "f41fa",
    "f41fb", "f41fc", "f41fe", "f41f1", "f41f2", "f41f6", "f41f7", "f41f8", "f41ea", "f41eb",
    "f41ed", "f41ee", "f41ef", "f41f0", "f41e1", "f41e3", "f41e5", "f41e7", "f41e8", "f41da",
    "f41dc", "f41dd", "f41df", "f41e0", "f41d1", "f41d2", "f41d3", "f41d4", "f41d5", "f41d6",
    "f41d7", "f41d8", "f41c9", "f41cb", "f41cd", "f41ce", "f41d0", "f41c1", "f41c2", "f41c3",
    "f41c4", "f41c6", "f41c7", "f41ba", "f41bb", "f41be", "f41c0", "f41b1", "f41b3", "f41b4",
  ].map(traceId),
};
