// Sample workspace for the demo copy: a fictional youth nonprofit, dated around today.
import { addDays, addMonths, today as todayIso } from "./dates";
import { buildPlan } from "./plan";
import { newGrant } from "./model";
import type { Grant, OrgSettings, Ratings } from "./types";

const R = (mission: number, competitive: number, value: number, capacity: number, relationship: number, strategic: number): Ratings => ({ mission, competitive, value, capacity, relationship, strategic });
const yes = { eligible: "yes", sam: "yes", purpose: "yes", match: "yes", partners: "yes" } as const;

export function sampleWorkspace(t = todayIso()): { grants: Grant[]; settings: OrgSettings } {
  const now = new Date().toISOString();
  const month1 = `${t.slice(0, 7)}-01`;
  const by = "Demo user";
  const mk = (id: string, p: Partial<Grant>) => newGrant({ id: `demo${id}`, owner: by, createdAt: now, touchedAt: now, updatedAt: now, ...p });

  const fedStart = addMonths(month1, -5);
  const fndStart = addMonths(month1, -11);
  const literacyDeadline = addDays(t, 45);
  const grants: Grant[] = [
    mk("wfp001", { title: "Youth Workforce Pathways", funder: "U.S. Department of Labor", funderType: "federal", amount: 750000, deadline: addDays(t, 80), stage: "qualifying", gate: { ...yes }, ratings: R(5, 4, 4, 3, 3, 5), estHours: 160, matchPct: 10, notes: "Program officer webinar recorded. Needs two employer partners." }),
    mk("lit002", {
      title: "Summer Literacy Expansion", funder: "Riverbend Community Foundation", funderType: "foundation", amount: 60000, deadline: literacyDeadline, stage: "writing", gate: { ...yes }, ratings: R(5, 4, 4, 4, 4, 3), estHours: 40,
      decision: { verdict: "go", by, at: now, reason: "Strong fit and a warm program officer", score: 4.25 },
      tasks: buildPlan("foundation", literacyDeadline, t, by),
    }),
    mk("men003", { title: "Mentoring for Teens", funder: "Hartwell Family Foundation", funderType: "foundation", amount: 35000, deadline: addDays(t, 115), stage: "prospect" }),
    mk("stm004", { title: "STEM After School", funder: "Acme Corporation Giving", funderType: "corporate", amount: 25000, deadline: addDays(t, 40), stage: "prospect" }),
    mk("nav005", { title: "Family Navigation Pilot", funder: "State Department of Human Services", funderType: "state", amount: 180000, deadline: addDays(t, -17), stage: "submitted", gate: { ...yes }, ratings: R(4, 3, 4, 3, 2, 4), estHours: 90 }),
    mk("cap006", { title: "Capital Repairs", funder: "City Neighborhood Fund", funderType: "local", amount: 15000, stage: "passed", ratings: R(2, 2, 2, 3, 2, 2), decision: { verdict: "nogo", by, at: now, reason: "Not mission work", score: 2.1 } }),
    mk("art007", { title: "Arts Access", funder: "Kresge Arts Fund", funderType: "foundation", amount: 40000, stage: "declined", ratings: R(3, 2, 3, 3, 1, 2) }),
    mk("ccl008", {
      title: "21st CCLC After School, Year 2", funder: "State Department of Education", funderType: "state", amount: 400000, stage: "awarded",
      award: {
        awardNumber: "S287C-114", amount: 400000, start: fedStart, end: addDays(addMonths(fedStart, 12), -1), federal: true, subaward: true, passThrough: "State Department of Education",
        indirect: "deminimis", indirectRate: 15, matchRequired: 40000, financialFrequency: "quarterly", financialDaysAfter: 30, performanceFrequency: "semiannual", performanceDaysAfter: 30,
        periodBasis: "calendar", finalDaysAfter: 60, traceCode: "CCL", programCode: "ASP",
        budget: [{ category: "Personnel", amount: 240000 }, { category: "Fringe benefits", amount: 60000 }, { category: "Supplies", amount: 25000 }, { category: "Contractual", amount: 23000 }, { category: "Indirect costs", amount: 52000 }],
        extraDates: [],
      },
      spend: [{ id: "s1", asOf: addDays(t, -21), spent: 98000, match: 6000, note: "Through last month" }],
    }),
    mk("hfc009", {
      title: "Healthy Families Coaching", funder: "Riverbend Community Foundation", funderType: "foundation", amount: 90000, stage: "awarded",
      award: {
        awardNumber: "RCF-031", amount: 90000, start: fndStart, end: addDays(addMonths(fndStart, 12), -1), federal: false, subaward: false, passThrough: "", indirect: "none", indirectRate: 0, matchRequired: 0,
        financialFrequency: "none", financialDaysAfter: 30, performanceFrequency: "semiannual", performanceDaysAfter: 30, periodBasis: "award", finalDaysAfter: 45, traceCode: "RCF", programCode: "",
        budget: [], extraDates: [{ id: "x1", label: "Site visit", date: addDays(t, 8) }],
      },
      spend: [{ id: "s2", asOf: addDays(t, -6), spent: 84000, match: 0, note: "" }],
    }),
  ];
  // The first progress report on the older award was sent.
  const hfc = grants.find((g) => g.id === "demohfc009")!;
  hfc.done[`${hfc.id}:performance:${addDays(addMonths(fndStart, 6), -1)}`] = addDays(t, -150);
  for (const g of grants) g.log = [{ id: "l0", at: now, by, text: "Added as sample data" }];
  return { grants, settings: { hourlyRate: 55, samExpires: addDays(t, 51), uei: "DEMO12345678", fiscalYearStart: 7, federalSpendThisYear: 0, reminderEmails: true } };
}
