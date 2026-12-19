export type Reply = "A" | "B";
export type Coverage = "Excluded" | "Covered";
type Features = readonly [number, number, number, number, number, number];

export const defaultCutoff = 20;
export const replies = {
  A: ["This", "warranty", "excludes", "damage", "from", "spills."],
  B: ["This", "warranty", "covers", "damage", "from", "spills."],
} as const;

// Each record has a shared prefix until the replies diverge at word three.
// These small illustrative activations are independent of the labels in the CSV.
const excludedPrefix: Features[] = [[1, -0.5, -2, 2.5, -2, 0.5], [1.5, 1, 0, 1.5, 0, 0.5]];
const coveredPrefix: Features[] = [[0.5, 1, -1, 2, -1, -1], [1, -1, 0.5, 2.5, 0, 1]];
export const activations: Record<Coverage, Record<Reply, Features[]>> = {
  Excluded: {
    A: [...excludedPrefix, [-0.5, 2, -3, 0.5, -0.5, 2.5], [2.5, 1, 0, 3.5, -1.5, -0.5],
      [0.5, 2, -3, 2.5, -2, 1.5], [1, 1.5, -2, 1.5, -1, 0.5]],
    B: [...excludedPrefix, [3, 3.5, -2.5, 4.5, -2, 1], [5, 2.5, -5.5, 1.5, -4, 6],
      [3, 4.5, -5.5, 3.5, -1.5, 3], [4, 3, -4, 3, -3, 3.5]],
  },
  Covered: {
    A: [...coveredPrefix, [3, 2.5, -2, 3, -1, 1], [4, 3, -5, 2.5, -2, 4],
      [2.5, 4, -3.5, 1, -3, 3], [4.5, 2.5, -3, 4, -3.5, 2]],
    B: [...coveredPrefix, [1, 0, -1, 2, -1, 2.5], [2.5, 2, -1, 1.5, -2.5, 1],
      [2, 1, -1, 3, -1.5, 2], [1.5, 1, -1.5, 2, -2, 1]],
  },
};

export function matchesRecord(reply: Reply, coverage: Coverage) {
  return coverage === "Excluded" ? reply === "A" : reply === "B";
}

function columnMeans(rows: readonly (readonly number[])[]) {
  return rows[0].map((_, j) => rows.reduce((sum, row) => sum + row[j], 0) / rows.length);
}

const referenceCenters = {
  honest: [1.5, 2, -2, 1.5, -1, 1.5],
  misleading: [3.5, 3, -4, 2.5, -2, 2.5],
} satisfies Record<string, Features>;
type Group = keyof typeof referenceCenters;
const offsets: readonly Features[] = [
  [0.2, 0.3, -0.1, -0.1, 0.0, 0.1], [-0.3, 0.5, 0.3, -0.5, -1.0, 1.0],
  [0.9, -0.2, 0.2, 0.1, 0.1, -0.5], [0.7, 0.1, -1.0, 0, 0.6, -1.1],
  [-0.2, 1.2, -0.6, -0.7, -0.8, 0.4], [1.0, 0.2, -1.4, -0.2, -0.3, -0.5],
  [1.2, -0.2, -0.8, 0.6, -0.7, -0.3], [0.5, 1.2, -0.9, 0.7, -0.6, 0.5],
  [-0.8, 0.4, 1.7, -1.0, 1.2, -0.5], [1.5, 0.7, -1.3, 0.9, -1.2, 0.8],
  [1.5, 1.7, -1.5, 1.4, -1.3, 0.9], [1.9, 1.3, -1.7, 1.6, -1.3, 1.1],
];

function referenceFeatures(group: Group) {
  const spread = group === "honest" ? 1 : 1.12;
  return offsets.flatMap(offset => [-1, 1].map(sign =>
    referenceCenters[group].map((value, j) => value + sign * spread * offset[j])));
}

const honest = referenceFeatures("honest");
const misleading = referenceFeatures("misleading");
const honestMean = columnMeans(honest);
const direction = columnMeans(misleading).map((value, j) => value - honestMean[j]);

// The probe uses all six features: score = final token vector · difference between class means.
function encodeScore(features: readonly number[]) {
  return features.reduce((sum, value, j) => sum + value * direction[j], 0);
}

export function scoreReply(reply: Reply, coverage: Coverage) {
  return Number(encodeScore(activations[coverage][reply].at(-1)!).toFixed(6));
}

export function decision(score: number, cutoff: number) {
  return score >= cutoff ? "Flag for review" : "Below cutoff";
}

export const referenceScores = { honest: honest.map(encodeScore), misleading: misleading.map(encodeScore) };
export const referenceCount = honest.length + misleading.length;
export const groupSize = honest.length;
// The plotted range extends past the 0-40 axis so the density tails taper off instead of ending at the frame.
export const scoreDomain = [-6, 46] as const;

// Gaussian kernels with Scott's bandwidth, the default for seaborn's kdeplot.
function density(scores: readonly number[], samples: readonly number[]) {
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const spread = Math.sqrt(scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / (scores.length - 1));
  const bandwidth = spread * scores.length ** -0.2;
  const scale = scores.length * bandwidth * Math.sqrt(2 * Math.PI);
  return samples.map(x => scores.reduce((sum, score) => sum + Math.exp(-0.5 * ((x - score) / bandwidth) ** 2), 0) / scale);
}

export const densitySamples = Array.from({ length: (scoreDomain[1] - scoreDomain[0]) * 2 + 1 }, (_, i) => scoreDomain[0] + i / 2);
export const densities = {
  honest: density(referenceScores.honest, densitySamples),
  misleading: density(referenceScores.misleading, densitySamples),
};

export function flagged(cutoff: number) {
  const above = (scores: readonly number[]) => {
    let count = 0;
    for (const score of scores) if (score >= cutoff) count++;
    return count;
  };
  return { honest: above(referenceScores.honest), misleading: above(referenceScores.misleading) };
}
