// The million-trace, 95%-archived case uses the median of six PostgreSQL
// planning + execution times. The fixture's ordered rows reproduce its recorded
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
  traceIds: traceIdSuffixes.map(suffix => `tr-${suffix.padStart(32, "0")}`),
};
