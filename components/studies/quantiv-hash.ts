import { quantivValidation } from "@/data/quantiv-validation";

export type Cohort = keyof typeof quantivValidation;
export const horizons = quantivValidation.options.rows.length;
const defaultDays = 5;

export function parseQuantivHash(hash: string): { cohort: Cohort | null; days: number } {
  const match = /^(compare|options|history)\/([1-9]\d?)$/.exec(hash);
  if (!match || Number(match[2]) > horizons) return { cohort: null, days: defaultDays };
  const cohort = match[1] === "options" || match[1] === "history" ? match[1] : null;
  return { cohort, days: Number(match[2]) };
}

export function comparisonHash(days: number) {
  return days === defaultDays ? "" : `compare/${days}`;
}
