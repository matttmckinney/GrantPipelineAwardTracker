// Building, cleaning and summarizing records.
import { addMonths, addDays, isIsoDate } from "./dates";
import { winChance } from "./scoring";
import { allObligations, obligationStatus } from "./compliance";
import { pace } from "./pace";
import { OPEN_STAGES, STAGES, FUNDER_TYPES, DEFAULT_SETTINGS, type AwardTerms, type Grant, type OrgSettings, type FunderType, type Stage, type Frequency } from "./types";

export const newId = (p = "g") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function newGrant(partial: Partial<Grant> = {}): Grant {
  const now = new Date().toISOString();
  return {
    id: newId(),
    title: "",
    funder: "",
    funderType: "foundation",
    program: "",
    amount: 0,
    deadline: "",
    loiDeadline: "",
    url: "",
    matchPct: 0,
    owner: "",
    notes: "",
    stage: "prospect",
    gate: {},
    ratings: {},
    estHours: 0,
    tasks: [],
    done: {},
    spend: [],
    log: [],
    createdAt: now,
    updatedAt: now,
    touchedAt: now,
    ...partial,
  };
}

/** A starting set of terms when an opportunity is won, filled from what we already know. */
export function defaultAward(g: Grant, todayIso: string): AwardTerms {
  const federal = g.funderType === "federal";
  const start = todayIso.slice(0, 8) + "01";
  return {
    awardNumber: "",
    amount: g.amount,
    start,
    end: addDays(addMonths(start, 12), -1),
    federal,
    subaward: g.funderType === "state",
    passThrough: "",
    indirect: federal ? "deminimis" : "none",
    indirectRate: federal ? 15 : 0,
    matchRequired: Math.round((g.amount * (g.matchPct || 0)) / 100),
    financialFrequency: federal ? "quarterly" : "annual",
    financialDaysAfter: 30,
    performanceFrequency: federal ? "semiannual" : "annual",
    performanceDaysAfter: 30,
    periodBasis: federal ? "calendar" : "award",
    finalDaysAfter: 60,
    traceCode: suggestTraceCode(g.funder),
    programCode: "",
    budget: [],
    extraDates: [],
  };
}

/** Three-letter funder code suggestion from the funder's name: "State Community College Fund" -> SCC. */
export function suggestTraceCode(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !["OF", "THE", "AND", "FOR", "FUND", "FOUNDATION", "INC"].includes(w));
  if (!words.length) return "";
  if (words.length === 1) return words[0].slice(0, 3);
  return words.slice(0, 3).map((w) => w[0]).join("");
}

// ---- cleaning input from the browser -------------------------------------------------

const str = (v: unknown, max = 500) => String(v ?? "").slice(0, max);
const num = (v: unknown, min = 0, max = 1e11) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
};
const date = (v: unknown) => (isIsoDate(v) ? v : "");
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const FREQS: Frequency[] = ["monthly", "quarterly", "semiannual", "annual", "none"];
const arr = (v: unknown, max = 200): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function cleanAward(v: unknown): AwardTerms | undefined {
  if (!v || typeof v !== "object") return undefined;
  const a = obj(v);
  return {
    awardNumber: str(a.awardNumber, 100),
    amount: num(a.amount),
    start: date(a.start),
    end: date(a.end),
    federal: !!a.federal,
    subaward: !!a.subaward,
    passThrough: str(a.passThrough, 200),
    indirect: oneOf(a.indirect, ["negotiated", "deminimis", "none"] as const, "none"),
    indirectRate: num(a.indirectRate, 0, 100),
    matchRequired: num(a.matchRequired),
    financialFrequency: oneOf(a.financialFrequency, FREQS, "quarterly"),
    financialDaysAfter: num(a.financialDaysAfter, 0, 365),
    performanceFrequency: oneOf(a.performanceFrequency, FREQS, "semiannual"),
    performanceDaysAfter: num(a.performanceDaysAfter, 0, 365),
    periodBasis: oneOf(a.periodBasis, ["calendar", "award"] as const, "calendar"),
    finalDaysAfter: num(a.finalDaysAfter, 0, 365),
    traceCode: str(a.traceCode, 8).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    programCode: str(a.programCode, 8).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    budget: arr(a.budget, 40).map((b) => ({ category: str(obj(b).category, 100), amount: num(obj(b).amount) })),
    extraDates: arr(a.extraDates, 60).map((x) => ({ id: str(obj(x).id, 40) || newId("d"), label: str(obj(x).label, 200), date: date(obj(x).date) })),
  };
}

/** Keeps only known fields, with sane types and sizes. Used by the server on every save. */
export function cleanGrant(v: unknown): Grant | null {
  const g = obj(v);
  const id = str(g.id, 40);
  if (!/^[a-z0-9]{6,40}$/i.test(id)) return null;
  const now = new Date().toISOString();
  const ratings: Grant["ratings"] = {};
  for (const [k, r] of Object.entries(obj(g.ratings))) {
    const n = Math.round(Number(r));
    if (["mission", "competitive", "value", "capacity", "relationship", "strategic"].includes(k) && n >= 1 && n <= 5) ratings[k as keyof Grant["ratings"]] = n;
  }
  const gate: Grant["gate"] = {};
  for (const [k, a] of Object.entries(obj(g.gate))) if (["yes", "no", "unsure", ""].includes(String(a))) gate[str(k, 40)] = a as Grant["gate"][string];
  const done: Record<string, string> = {};
  for (const [k, d] of Object.entries(obj(g.done)).slice(0, 2000)) if (isIsoDate(d)) done[str(k, 200)] = d;
  const dec = obj(g.decision);
  return {
    id,
    title: str(g.title, 200),
    funder: str(g.funder, 200),
    funderType: oneOf(g.funderType, FUNDER_TYPES.map((f) => f.id), "foundation" as FunderType),
    program: str(g.program, 200),
    amount: num(g.amount),
    deadline: date(g.deadline),
    loiDeadline: date(g.loiDeadline),
    url: /^https?:\/\//i.test(str(g.url)) ? str(g.url, 1000) : "",
    matchPct: num(g.matchPct, 0, 1000),
    owner: str(g.owner, 120),
    notes: str(g.notes, 8000),
    stage: oneOf(g.stage, STAGES.map((s) => s.id), "prospect" as Stage),
    gate,
    ratings,
    estHours: num(g.estHours, 0, 10000),
    decision: g.decision
      ? { verdict: oneOf(dec.verdict, ["go", "discuss", "nogo"] as const, "discuss"), by: str(dec.by, 120), at: str(dec.at, 40), reason: str(dec.reason, 2000), score: num(dec.score, 0, 5) }
      : undefined,
    tasks: arr(g.tasks, 60).map((t) => {
      const o = obj(t);
      return { id: str(o.id, 40) || newId("t"), label: str(o.label, 200), due: date(o.due), owner: str(o.owner, 120), done: !!o.done, compressed: !!o.compressed };
    }),
    award: cleanAward(g.award),
    done,
    spend: arr(g.spend, 300).map((s) => {
      const o = obj(s);
      return { id: str(o.id, 40) || newId("s"), asOf: date(o.asOf), spent: num(o.spent), match: num(o.match), note: str(o.note, 500) };
    }).filter((s) => s.asOf),
    log: arr(g.log, 500).map((l) => {
      const o = obj(l);
      return { id: str(o.id, 40) || newId("l"), at: str(o.at, 40), by: str(o.by, 120), text: str(o.text, 2000) };
    }),
    createdAt: str(g.createdAt, 40) || now,
    updatedAt: now,
    touchedAt: str(g.touchedAt, 40) || now,
  };
}

export function cleanSettings(v: unknown): OrgSettings {
  const s = obj(v);
  return {
    hourlyRate: num(s.hourlyRate ?? DEFAULT_SETTINGS.hourlyRate, 0, 2000),
    samExpires: date(s.samExpires),
    uei: str(s.uei, 12).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    fiscalYearStart: Math.round(num(s.fiscalYearStart ?? 7, 1, 12)) || 7,
    federalSpendThisYear: num(s.federalSpendThisYear),
    reminderEmails: s.reminderEmails === undefined ? true : !!s.reminderEmails,
  };
}

// ---- summaries -------------------------------------------------------------------------

export function dashboard(grants: Grant[], settings: OrgSettings, todayIso: string) {
  const open = grants.filter((g) => OPEN_STAGES.includes(g.stage));
  const weighted = open.reduce((acc, g) => acc + g.amount * winChance(grants, g.funderType).p, 0);
  const requested = open.reduce((acc, g) => acc + g.amount, 0);
  const awarded = grants.filter((g) => g.stage === "awarded");
  const decided = grants.filter((g) => g.stage === "awarded" || g.stage === "declined");
  const winRate = decided.length ? awarded.length / decided.length : null;
  const obligations = allObligations(grants, settings).map((o) => ({ ...o, status: obligationStatus(o, grants, todayIso) }));
  const attention = obligations.filter((o) => o.status === "overdue" || o.status === "soon");
  const paces = awarded.map((g) => ({ g, p: pace(g, todayIso) })).filter((x) => x.p && (x.p.status === "behind" || x.p.status === "ahead" || x.p.matchStatus === "short"));
  const year = todayIso.slice(0, 4);
  const hoursThisYear = grants.filter((g) => g.stage !== "prospect" && g.stage !== "passed" && (g.deadline || g.createdAt).startsWith(year)).reduce((a, g) => a + (g.estHours || 0), 0);
  const activeAwards = awarded.filter((g) => g.award && g.award.end >= todayIso);
  const activeAwardTotal = activeAwards.reduce((a, g) => a + (g.award?.amount || 0), 0);
  const byStage = STAGES.map((s) => ({ ...s, count: grants.filter((g) => g.stage === s.id).length, amount: grants.filter((g) => g.stage === s.id).reduce((a, g) => a + g.amount, 0) }));
  return { open, weighted, requested, awarded, decided, winRate, obligations, attention, paces, hoursThisYear, activeAwards, activeAwardTotal, byStage };
}

/** Trace Key funder rows for TRACE (CSV): one row per award with a funder code. */
export function traceKeyCsv(grants: Grant[]) {
  const rows = [["Funder code", "Funder name", "Award", "Award number", "Program code", "Start", "End", "Amount", "Federal"]];
  for (const g of grants) {
    const t = g.award;
    if (g.stage !== "awarded" || !t?.traceCode) continue;
    rows.push([t.traceCode, g.funder, g.title, t.awardNumber, t.programCode, t.start, t.end, String(t.amount), t.federal ? "Yes" : "No"]);
  }
  return rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
}

export const money = (n: number, short = false) => {
  if (short && Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (short && Math.abs(n) >= 1e4) return `$${Math.round(n / 1e3)}k`;
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
};
