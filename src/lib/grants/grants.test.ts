import { describe, expect, it } from "vitest";
import { federalHolidays, isWorkingDay, workingDaysBefore, workingDaysBetween, addMonths } from "./dates";
import { band, economics, evaluateGate, recommend, weightedScore, winChance, bandHistory } from "./scoring";
import { buildPlan, planProgress } from "./plan";
import { awardObligations, periodEnds, allObligations, obligationStatus } from "./compliance";
import { pace } from "./pace";
import { cleanGrant, defaultAward, newGrant, suggestTraceCode, traceKeyCsv, dashboard } from "./model";
import { toIcs } from "./ics";
import { DEFAULT_SETTINGS, type Grant } from "./types";

describe("dates", () => {
  it("knows 2026 federal holidays, observed", () => {
    const h = federalHolidays(2026);
    expect(h.has("2026-01-19")).toBe(true); // MLK
    expect(h.has("2026-05-25")).toBe(true); // Memorial Day
    expect(h.has("2026-07-03")).toBe(true); // July 4 is a Saturday -> observed Friday
    expect(h.has("2026-11-26")).toBe(true); // Thanksgiving
    expect(h.has("2026-12-25")).toBe(true);
  });
  it("skips weekends and holidays when counting back", () => {
    expect(isWorkingDay("2026-12-25")).toBe(false);
    // Monday Dec 28 2026, two working days back: Thu Dec 24 (Fri 25 is Christmas)
    expect(workingDaysBefore("2026-12-28", 2)).toBe("2026-12-23");
    expect(workingDaysBetween("2026-12-21", "2026-12-28")).toBe(4);
  });
  it("adds months without spilling past month end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});

const g = (p: Partial<Grant> = {}) => newGrant({ id: "gtest" + Math.random().toString(36).slice(2, 8), ...p });

describe("go or no-go", () => {
  it("weights the six criteria", () => {
    expect(weightedScore({ mission: 5, competitive: 4, value: 3, capacity: 4, relationship: 2, strategic: 3 })).toBe(3.75);
    expect(weightedScore({ mission: 5 })).toBeNull();
    expect(band(3.5)).toBe("go");
    expect(band(3.49)).toBe("discuss");
    expect(band(2.79)).toBe("nogo");
  });
  it("fails the gate on any No and on short lead time", () => {
    const x = g({ funderType: "federal", deadline: "2027-01-08", gate: { eligible: "yes", sam: "yes", purpose: "yes", match: "yes", partners: "yes" } });
    const r = evaluateGate(x, "2026-12-21");
    expect(r.status).toBe("fail");
    expect(r.failed).toEqual(["leadtime"]);
    const y = { ...x, deadline: "2027-03-01" };
    expect(evaluateGate(y, "2026-12-21").status).toBe("pass");
  });
  it("reads SAM from the org expiry when unanswered", () => {
    const x = g({ funderType: "federal", deadline: "2027-03-01", gate: { eligible: "yes", purpose: "yes", match: "yes", partners: "yes" } });
    expect(evaluateGate(x, "2026-12-21", "2027-02-01").failed).toContain("sam");
    expect(evaluateGate(x, "2026-12-21", "2027-06-01").status).toBe("pass");
  });
  it("blends the prior win rate with the team's record", () => {
    const hist = [g({ stage: "awarded" }), g({ stage: "awarded" }), g({ stage: "declined" })];
    const w = winChance(hist, "foundation");
    expect(w.p).toBeCloseTo((2 + 5 * 0.25) / 8, 5);
  });
  it("compares the cost of applying with expected value", () => {
    const e = economics(50000, 60, 55, 0.25);
    expect(e.cost).toBe(3300);
    expect(e.expected).toBe(12500);
    expect(e.warn).toBe(true);
  });
  it("turns a strong score with weak economics into discuss", () => {
    const x = g({
      funderType: "foundation",
      amount: 5000,
      estHours: 40,
      deadline: "2027-04-01",
      gate: { eligible: "yes", purpose: "yes", match: "yes", partners: "yes" },
      ratings: { mission: 5, competitive: 5, value: 4, capacity: 4, relationship: 4, strategic: 4 },
    });
    const r = recommend(x, [], "2026-12-21", 55);
    expect(r.verdict).toBe("discuss");
  });
  it("tracks win rate by score band", () => {
    const h = bandHistory([g({ stage: "awarded", ratings: { mission: 5, competitive: 5, value: 5, capacity: 5, relationship: 5, strategic: 5 } }), g({ stage: "declined", ratings: { mission: 1, competitive: 1, value: 1, capacity: 1, relationship: 1, strategic: 1 } })]);
    expect(h.go).toEqual({ wins: 1, decided: 1 });
    expect(h.nogo).toEqual({ wins: 0, decided: 1 });
  });
});

describe("application plan", () => {
  it("builds the federal plan backward, submission 2 working days early", () => {
    const tasks = buildPlan("federal", "2027-03-15", "2026-12-21");
    expect(tasks).toHaveLength(11);
    expect(tasks.at(-1)!.due).toBe("2027-03-11");
    expect(tasks[0].due < tasks.at(-1)!.due).toBe(true);
    expect(tasks.every((t) => !t.compressed)).toBe(true);
  });
  it("marks tasks compressed when the deadline is close", () => {
    const tasks = buildPlan("federal", "2027-01-15", "2026-12-21");
    const p = planProgress(tasks, "2026-12-21");
    expect(p.compressed).toBeGreaterThan(0);
    expect(tasks.filter((t) => t.compressed).every((t) => t.due === "2026-12-21")).toBe(true);
  });
});

describe("compliance calendar", () => {
  it("finds calendar quarter ends inside the award", () => {
    expect(periodEnds("2026-10-01", "2027-09-30", "quarterly", "calendar")).toEqual(["2026-12-31", "2027-03-31", "2027-06-30"]);
    expect(periodEnds("2026-10-15", "2027-10-14", "annual", "award")).toEqual([]);
    expect(periodEnds("2026-10-15", "2028-10-14", "annual", "award")).toEqual(["2027-10-14"]);
  });
  it("sets the federal closeout at 120 days, 90 for subawards", () => {
    const x = g({ stage: "awarded", funderType: "federal", amount: 400000 });
    x.award = { ...defaultAward(x, "2026-10-05"), start: "2026-10-01", end: "2027-09-30" };
    const obs = awardObligations(x);
    expect(obs.find((o) => o.kind === "final")!.date).toBe("2028-01-28");
    expect(obs.find((o) => o.kind === "renewal")!.date).toBe("2027-07-02");
    expect(obs.find((o) => o.kind === "retention")!.date).toBe("2031-01-28");
    expect(obs.filter((o) => o.kind === "financial").map((o) => o.date)).toEqual(["2027-01-30", "2027-04-30", "2027-07-30"]);
    x.award.subaward = true;
    expect(awardObligations(x).find((o) => o.kind === "final")!.date).toBe("2027-12-29");
  });
  it("adds SAM renewal and open tasks, and marks status", () => {
    const x = g({ stage: "writing", deadline: "2027-02-01", tasks: buildPlan("foundation", "2027-02-01", "2026-12-21") });
    const all = allObligations([x], { ...DEFAULT_SETTINGS, samExpires: "2027-03-01" });
    expect(all.some((o) => o.kind === "sam" && o.date === "2026-12-31")).toBe(true);
    expect(all.some((o) => o.kind === "deadline")).toBe(true);
    const sam = all.find((o) => o.kind === "sam")!;
    expect(obligationStatus(sam, [x], "2026-12-21")).toBe("soon");
    expect(obligationStatus(sam, [x], "2027-01-05")).toBe("overdue");
  });
});

describe("pace", () => {
  it("flags spending behind time elapsed", () => {
    const x = g({ stage: "awarded" });
    x.award = { ...defaultAward(x, "2026-01-01"), amount: 100000, start: "2026-01-01", end: "2026-12-31", matchRequired: 20000 };
    x.spend = [{ id: "s1", asOf: "2026-07-01", spent: 30000, match: 4000, note: "" }];
    const p = pace(x, "2026-07-01")!;
    expect(Math.round(p.elapsedPct)).toBe(50);
    expect(p.status).toBe("behind");
    expect(p.matchStatus).toBe("short");
  });
});

describe("model", () => {
  it("suggests funder codes", () => {
    expect(suggestTraceCode("State Community College Fund")).toBe("SCC");
    expect(suggestTraceCode("Kresge Foundation")).toBe("KRE");
  });
  it("cleans untrusted input", () => {
    const c = cleanGrant({ id: "abc123", title: "x".repeat(900), amount: "-5", stage: "hacked", ratings: { mission: 9, value: 3 }, url: "javascript:alert(1)", deadline: "2027-13-01" })!;
    expect(c.title.length).toBe(200);
    expect(c.amount).toBe(0);
    expect(c.stage).toBe("prospect");
    expect(c.ratings).toEqual({ value: 3 });
    expect(c.url).toBe("");
    expect(c.deadline).toBe("");
    expect(cleanGrant({ id: "../x" })).toBeNull();
  });
  it("exports Trace Key funder rows and calendar files", () => {
    const x = g({ stage: "awarded", title: "Pathways, Year 1", funder: "State Community College Fund" });
    x.award = { ...defaultAward(x, "2026-10-01") };
    expect(traceKeyCsv([x]).split("\n")[1]).toMatch(/^SCC,State Community College Fund,"Pathways, Year 1"/);
    const ics = toIcs(awardObligations(x));
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART;VALUE=DATE:");
  });
  it("summarizes the dashboard", () => {
    const d = dashboard([g({ stage: "writing", amount: 100000, funderType: "federal" }), g({ stage: "awarded" }), g({ stage: "declined" })], DEFAULT_SETTINGS, "2026-12-21");
    expect(d.winRate).toBe(0.5);
    expect(d.requested).toBe(100000);
    expect(d.weighted).toBeGreaterThan(0);
  });
});
