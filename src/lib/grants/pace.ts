// Spending and match pace: is the award being spent in step with time?
import { daysBetween } from "./dates";
import type { Grant } from "./types";

export const PACE_TOLERANCE = 10; // percentage points

export interface Pace {
  asOf: string;
  elapsedPct: number;
  spentPct: number;
  gap: number; // spentPct - elapsedPct
  status: "on" | "behind" | "ahead" | "none";
  matchPct: number | null; // match to date as % of required
  matchStatus: "on" | "short" | "none";
  remaining: number;
  monthlyNeeded: number | null; // to spend the rest by the end date
}

export function pace(g: Grant, todayIso: string): Pace | null {
  const t = g.award;
  if (!t || !t.start || !t.end || !t.amount) return null;
  const last = [...(g.spend ?? [])].sort((a, b) => a.asOf.localeCompare(b.asOf)).at(-1);
  const asOf = last?.asOf ?? todayIso;
  const total = Math.max(1, daysBetween(t.start, t.end));
  const elapsed = Math.min(total, Math.max(0, daysBetween(t.start, asOf)));
  const elapsedPct = (elapsed / total) * 100;
  if (!last) {
    return { asOf, elapsedPct, spentPct: 0, gap: 0, status: "none", matchPct: null, matchStatus: "none", remaining: t.amount, monthlyNeeded: null };
  }
  const spentPct = (last.spent / t.amount) * 100;
  const gap = spentPct - elapsedPct;
  const status = gap < -PACE_TOLERANCE ? "behind" : gap > PACE_TOLERANCE ? "ahead" : "on";
  let matchPct: number | null = null;
  let matchStatus: Pace["matchStatus"] = "none";
  if (t.matchRequired > 0) {
    matchPct = (last.match / t.matchRequired) * 100;
    matchStatus = matchPct + PACE_TOLERANCE < elapsedPct ? "short" : "on";
  }
  const remaining = Math.max(0, t.amount - last.spent);
  const monthsLeft = Math.max(0, daysBetween(asOf, t.end)) / 30.44;
  return { asOf, elapsedPct, spentPct, gap, status, matchPct, matchStatus, remaining, monthlyNeeded: monthsLeft > 0.5 ? remaining / monthsLeft : null };
}
