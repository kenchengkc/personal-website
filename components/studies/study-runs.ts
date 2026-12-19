// Give both default runs an explicit address now that the base URL compares them.
export function mlflowRuns(hash: string) {
  const visits = ["visits", "fresh/visits", "archived/visits"].includes(hash);
  return {
    visits,
    overview: visits ? "visits" : "",
    runs: [
      { title: "Fresh queue", hash: visits ? "fresh/visits" : "fresh" },
      { title: "Oldest 95% archived", hash: visits ? "archived/visits" : "archived" },
    ],
  };
}

export function asterRuns(hash: string) {
  const kernels = ["compare/kernels", "small/kernels", "kernels"].includes(hash);
  return {
    kernels,
    overview: kernels ? "compare/kernels" : "",
    runs: [
      { title: "Small workload", hash: kernels ? "small/kernels" : "small" },
      { title: "Large workload", hash: kernels ? "kernels" : "large" },
    ],
  };
}
