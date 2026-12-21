// Award compliance calendar (SOP R6, R7). Turns an award's terms into every dated obligation.
// Federal rules used (2 CFR 200, 2024 revision, for awards starting on or after Oct 1, 2024):
//   200.344  final reports and liquidation within 120 days of the end date (90 for subrecipients)
//   200.308  prior approval for scope, key personnel and some budget changes; a one-time
//            no-cost extension needs notice at least 10 days before the end date
//   200.334  records kept 3 years from the final financial report
//   200.414  15 percent de minimis indirect rate
//   200.501  Single Audit when federal spending in a fiscal year reaches $1,000,000
import { addDays, addMonths, daysBetween, toDate, iso } from "./dates";
import type { AwardTerms, Frequency, Grant, OrgSettings } from "./types";

export type ObligationKind = "financial" | "performance" | "final" | "extension" | "renewal" | "retention" | "sam" | "custom" | "task" | "deadline";

export interface Obligation {
  key: string; // stable id, used to mark it done
  grantId: string | null;
  grantTitle: string;
  kind: ObligationKind;
  label: string;
  date: string;
  periodEnd?: string;
  rule?: string;
}

export type ObligationStatus = "done" | "overdue" | "soon" | "upcoming";

export const KIND_LABEL: Record<ObligationKind, string> = {
  financial: "Financial report",
  performance: "Progress report",
  final: "Closeout",
  extension: "Extension decision",
  renewal: "Renewal review",
  retention: "Records",
  sam: "SAM.gov",
  custom: "Award date",
  task: "Application task",
  deadline: "Application deadline",
};

const MONTHS_PER: Record<Exclude<Frequency, "none">, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

/** Period end dates for a report frequency, ending before the award's end date. */
export function periodEnds(start: string, end: string, freq: Frequency, basis: "calendar" | "award"): string[] {
  if (freq === "none" || !start || !end || end <= start) return [];
  const step = MONTHS_PER[freq];
  const out: string[] = [];
  if (basis === "award") {
    for (let i = 1; i < 600; i++) {
      const pe = addDays(addMonths(start, step * i), -1);
      if (pe >= end) break;
      out.push(pe);
    }
    return out;
  }
  // Calendar periods: months 3, 6, 9, 12 for quarterly; 6 and 12 for semiannual; 12 for annual.
  const d = toDate(start);
  let y = d.getUTCFullYear();
  let m = d.getUTCMonth(); // 0-based
  for (let i = 0; i < 600; i++) {
    if ((m + 1) % step === 0) {
      const pe = iso(new Date(Date.UTC(y, m + 1, 0)));
      if (pe >= end) break;
      if (pe >= start) out.push(pe);
    }
    m++;
    if (m === 12) {
      m = 0;
      y++;
    }
  }
  return out;
}

export function finalDueDays(t: AwardTerms) {
  if (t.federal) return t.subaward ? 90 : 120;
  return t.finalDaysAfter || 60;
}

export function awardObligations(g: Grant): Obligation[] {
  const t = g.award;
  if (!t || !t.start || !t.end) return [];
  const base = { grantId: g.id, grantTitle: g.title };
  const out: Obligation[] = [];
  const freqLabel = (f: Frequency) => (f === "semiannual" ? "Semiannual" : f[0].toUpperCase() + f.slice(1));

  const reports = (kind: "financial" | "performance", freq: Frequency, after: number) => {
    for (const pe of periodEnds(t.start, t.end, freq, t.periodBasis)) {
      out.push({
        ...base,
        key: `${g.id}:${kind}:${pe}`,
        kind,
        label: `${freqLabel(freq)} ${kind === "financial" ? "financial report" : "progress report"}`,
        date: addDays(pe, after || 30),
        periodEnd: pe,
      });
    }
  };
  reports("financial", t.financialFrequency, t.financialDaysAfter);
  reports("performance", t.performanceFrequency, t.performanceDaysAfter);

  const fd = finalDueDays(t);
  out.push({
    ...base,
    key: `${g.id}:final`,
    kind: "final",
    label: t.federal ? "Final financial and progress reports; all costs paid (liquidated)" : "Final report",
    date: addDays(t.end, fd),
    periodEnd: t.end,
    rule: t.federal ? `2 CFR 200.344: ${fd} calendar days after the end date${t.subaward ? " for subrecipients, or earlier if the pass-through entity says so" : ""}.` : undefined,
  });

  if (daysBetween(t.start, t.end) > 120) {
    out.push({
      ...base,
      key: `${g.id}:extension`,
      kind: "extension",
      label: "Decide on a no-cost extension",
      date: addDays(t.end, -30),
      rule: t.federal ? "2 CFR 200.308: a one-time extension of up to 12 months needs notice at least 10 days before the end date; some agencies require prior approval." : undefined,
    });
    out.push({ ...base, key: `${g.id}:renewal`, kind: "renewal", label: "Renewal review: results, cost per outcome, reapply?", date: addDays(t.end, -90) });
  }

  if (t.federal) {
    out.push({
      ...base,
      key: `${g.id}:retention`,
      kind: "retention",
      label: "Records may be disposed of after this date (unless an audit or claim is open)",
      date: addMonths(addDays(t.end, fd), 36),
      rule: "2 CFR 200.334: keep records 3 years from the final financial report.",
    });
  }

  for (const x of t.extraDates ?? []) {
    if (x.date) out.push({ ...base, key: `${g.id}:custom:${x.id}`, kind: "custom", label: x.label || "Award date", date: x.date });
  }
  return out;
}

/** Everything dated for the organization: award obligations, open plan tasks, deadlines and SAM.gov. */
export function allObligations(grants: Grant[], settings: OrgSettings): Obligation[] {
  const out: Obligation[] = [];
  for (const g of grants) {
    if (g.stage === "awarded") out.push(...awardObligations(g));
    if (g.stage === "writing" || g.stage === "qualifying") {
      for (const task of g.tasks) {
        if (!task.done) out.push({ key: `${g.id}:task:${task.id}`, grantId: g.id, grantTitle: g.title, kind: "task", label: task.label, date: task.due });
      }
      if (g.deadline) out.push({ key: `${g.id}:deadline`, grantId: g.id, grantTitle: g.title, kind: "deadline", label: `Funder deadline: ${g.funder || g.title}`, date: g.deadline });
    }
  }
  if (settings.samExpires) {
    out.push({
      key: `org:sam:${settings.samExpires}`,
      grantId: null,
      grantTitle: "Organization",
      kind: "sam",
      label: "Start SAM.gov renewal (registration expires in 60 days)",
      date: addDays(settings.samExpires, -60),
      rule: "SAM.gov registration must be renewed every year. An expired registration blocks federal applications and payments.",
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.grantTitle.localeCompare(b.grantTitle));
}

export function obligationStatus(o: Obligation, grants: Grant[], todayIso: string, soonDays = 14): ObligationStatus {
  const g = o.grantId ? grants.find((x) => x.id === o.grantId) : null;
  if (g?.done?.[o.key]) return "done";
  if (o.date < todayIso) return "overdue";
  if (daysBetween(todayIso, o.date) <= soonDays) return "soon";
  return "upcoming";
}

/** Prior-approval checklist for federal awards (2 CFR 200.308), shown on each award. */
export const PRIOR_APPROVAL = [
  "Change in scope or objectives, even without a budget change",
  "Change of a key person named in the award",
  "Key person away 3 months or more, or cutting their time on the project by 25 percent",
  "Adding costs that need approval under the cost principles (Subpart E)",
  "Moving funds between direct costs and participant support costs",
  "Subawarding work not described in the approved application",
  "Moving more than 10 percent of the total budget between categories, when the federal share is over the simplified acquisition threshold and the agency requires it",
  "No-cost extension: tell the agency at least 10 days before the end date",
];

export const SINGLE_AUDIT_THRESHOLD = 1_000_000;
export const DE_MINIMIS_RATE = 15;
