// Go or no-go (SOP Part B 8.1, R2): an eligibility gate, a weighted score, the cost of
// applying against its expected value, and a win chance that learns from the team's record.
import { workingDaysBetween, daysBetween } from "./dates";
import type { CriterionId, FunderType, GateAnswer, Grant, Ratings } from "./types";

export interface GateItem {
  id: string;
  label: string;
  help: string;
  federalOnly?: boolean;
}

export const GATE: GateItem[] = [
  { id: "eligible", label: "We are an eligible applicant type", help: "Check the eligibility section: entity type, location, size, prior grantee rules." },
  {
    id: "sam",
    label: "SAM.gov is active past the deadline and we have a UEI",
    help: "Federal and most state pass-through funds need it. SAM must be renewed every year, and an expired registration blocks submission.",
    federalOnly: true,
  },
  { id: "purpose", label: "The purpose is allowable and fits a current program", help: "If we would have to invent a program to fit, the answer is No." },
  { id: "match", label: "We can meet the match or cost share", help: "Name the source. In-kind counts only if the funder allows it." },
  { id: "partners", label: "Required partners and letters can be secured in time", help: "Letters usually take 2 to 4 weeks to collect." },
  { id: "leadtime", label: "There is enough lead time", help: "Filled in from the deadline: 15 working days for foundations and corporate, 20 for state and local, 30 for federal." },
];

/** Minimum working days between today and the deadline before the lead-time gate passes. */
export const MIN_LEAD: Record<FunderType, number> = { foundation: 15, corporate: 15, state: 20, local: 20, federal: 30 };

export interface Criterion {
  id: CriterionId;
  label: string;
  weight: number;
  anchors: [string, string, string]; // what a 1, a 3 and a 5 look like
}

export const CRITERIA: Criterion[] = [
  { id: "mission", label: "Mission fit", weight: 0.25, anchors: ["We would stretch to fit", "Fits a program we run", "Funds exactly what we already do well"] },
  { id: "competitive", label: "Competitiveness", weight: 0.2, anchors: ["Weak track record or data for this", "Comparable to typical applicants", "Strong results, data and past wins here"] },
  { id: "value", label: "Value for effort", weight: 0.2, anchors: ["Small award, heavy application", "Fair for the work", "Large award, light application or reuse"] },
  { id: "capacity", label: "Capacity to deliver", weight: 0.15, anchors: ["Would need new staff and systems", "Some strain, manageable", "Staff and systems already in place"] },
  { id: "relationship", label: "Relationship with funder", weight: 0.1, anchors: ["No contact", "Some contact or past application", "Current or past grantee, program officer engaged"] },
  { id: "strategic", label: "Strategic value", weight: 0.1, anchors: ["One-off money", "Helps a current priority", "Opens a long-term funding stream or partnership"] },
];

export const THRESHOLDS = { go: 3.5, discuss: 2.8 };

/** Starting guesses for the chance of winning, by funder type, before the team has a record. */
export const PRIOR_WIN: Record<FunderType, number> = { federal: 0.2, state: 0.3, foundation: 0.25, corporate: 0.3, local: 0.4 };
const PRIOR_STRENGTH = 5; // the prior counts as 5 past applications

export function weightedScore(r: Ratings): number | null {
  if (!CRITERIA.every((c) => typeof r[c.id] === "number")) return null;
  const s = CRITERIA.reduce((acc, c) => acc + c.weight * (r[c.id] as number), 0);
  return Math.round(s * 100) / 100;
}

export type Band = "go" | "discuss" | "nogo";
export function band(score: number): Band {
  if (score >= THRESHOLDS.go) return "go";
  if (score >= THRESHOLDS.discuss) return "discuss";
  return "nogo";
}

export function gateItems(type: FunderType) {
  return GATE.filter((g) => !g.federalOnly || type === "federal" || type === "state");
}

/** The lead-time answer worked out from the deadline. */
export function leadTimeAnswer(g: Pick<Grant, "deadline" | "funderType">, todayIso: string): GateAnswer {
  if (!g.deadline) return "unsure";
  return workingDaysBetween(todayIso, g.deadline) >= MIN_LEAD[g.funderType] ? "yes" : "no";
}

/** SAM answer from the org's registration expiry, when known. */
export function samAnswer(deadline: string, samExpires: string): GateAnswer {
  if (!samExpires || !deadline) return "";
  return samExpires > deadline ? "yes" : "no";
}

export interface GateResult {
  status: "pass" | "fail" | "open";
  failed: string[];
  open: string[];
}

export function evaluateGate(g: Grant, todayIso: string, samExpires = ""): GateResult {
  const items = gateItems(g.funderType);
  const failed: string[] = [];
  const open: string[] = [];
  for (const it of items) {
    let a = g.gate[it.id] ?? "";
    if (it.id === "leadtime") a = leadTimeAnswer(g, todayIso);
    if (it.id === "sam" && !a) a = samAnswer(g.deadline, samExpires);
    if (a === "no") failed.push(it.id);
    else if (a !== "yes") open.push(it.id);
  }
  return { status: failed.length ? "fail" : open.length ? "open" : "pass", failed, open };
}

/** The team's own record by funder type: decided = awarded + declined. */
export function record(grants: Grant[], type?: FunderType) {
  const pool = grants.filter((g) => (!type || g.funderType === type) && (g.stage === "awarded" || g.stage === "declined"));
  const wins = pool.filter((g) => g.stage === "awarded").length;
  return { wins, decided: pool.length };
}

/** Chance of winning: the prior for the funder type, pulled toward the team's own record. */
export function winChance(grants: Grant[], type: FunderType) {
  const { wins, decided } = record(grants, type);
  const p = (wins + PRIOR_STRENGTH * PRIOR_WIN[type]) / (decided + PRIOR_STRENGTH);
  return { p, wins, decided, prior: PRIOR_WIN[type] };
}

export interface Economics {
  cost: number; // staff cost to apply
  expected: number; // amount x chance
  ratio: number | null; // expected value / cost
  warn: boolean; // expected value under 10x the cost of applying
}

export function economics(amount: number, hours: number, rate: number, p: number): Economics {
  const cost = Math.max(0, hours) * Math.max(0, rate);
  const expected = Math.max(0, amount) * p;
  const ratio = cost > 0 ? expected / cost : null;
  return { cost, expected, ratio, warn: ratio !== null && ratio < 10 };
}

export interface Recommendation {
  verdict: Band | "blocked";
  score: number | null;
  reasons: string[];
}

/** Puts gate, score and economics together into one recommendation with plain reasons. */
export function recommend(g: Grant, grants: Grant[], todayIso: string, rate: number, samExpires = ""): Recommendation {
  const gate = evaluateGate(g, todayIso, samExpires);
  const score = weightedScore(g.ratings);
  const reasons: string[] = [];
  const label = (id: string) => GATE.find((x) => x.id === id)?.label.toLowerCase() ?? id;
  if (gate.status === "fail") {
    return { verdict: "nogo", score, reasons: gate.failed.map((id) => `Gate failed: ${label(id)}.`) };
  }
  if (gate.status === "open") reasons.push(`Answer the gate first: ${gate.open.map(label).join("; ")}.`);
  if (score === null) {
    reasons.push("Rate all six criteria to get a score.");
    return { verdict: "blocked", score, reasons };
  }
  const b = band(score);
  reasons.push(
    b === "go"
      ? `Score ${score.toFixed(2)} is at or above ${THRESHOLDS.go}.`
      : b === "discuss"
        ? `Score ${score.toFixed(2)} is between ${THRESHOLDS.discuss} and ${THRESHOLDS.go}: talk it through before committing.`
        : `Score ${score.toFixed(2)} is below ${THRESHOLDS.discuss}.`,
  );
  const { p } = winChance(grants.filter((x) => x.id !== g.id), g.funderType);
  const eco = economics(g.amount, g.estHours, rate, p);
  if (eco.warn) reasons.push(`Expected value is only ${eco.ratio!.toFixed(1)} times the cost of applying (aim for 10 or more).`);
  if (gate.status === "open") return { verdict: "blocked", score, reasons };
  return { verdict: b === "go" && eco.warn ? "discuss" : b, score, reasons };
}

/** Win rate by score band, from decided applications that were scored. */
export function bandHistory(grants: Grant[]) {
  const out = { go: { wins: 0, decided: 0 }, discuss: { wins: 0, decided: 0 }, nogo: { wins: 0, decided: 0 } };
  for (const g of grants) {
    if (g.stage !== "awarded" && g.stage !== "declined") continue;
    const s = g.decision?.score ?? weightedScore(g.ratings);
    if (s === null || s === undefined) continue;
    const b = out[band(s)];
    b.decided++;
    if (g.stage === "awarded") b.wins++;
  }
  return out;
}

/** True when a prospect has sat untouched for 90 days (R1 quarterly review). */
export function needsReview(g: Grant, todayIso: string) {
  return g.stage === "prospect" && daysBetween(g.touchedAt.slice(0, 10), todayIso) >= 90;
}
