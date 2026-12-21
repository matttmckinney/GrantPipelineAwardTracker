// Application plan (SOP R4, R5): tasks laid out backward from the deadline in working days.
import { workingDaysBefore } from "./dates";
import type { FunderType, PlanTask } from "./types";

export interface TemplateTask {
  label: string;
  before: number; // working days before the funder's deadline
}

/** Internal submission deadline: everything is in 2 working days before the funder's. */
export const SUBMIT_BUFFER = 2;

const FEDERAL: TemplateTask[] = [
  { label: "Confirm SAM.gov, UEI and Grants.gov roles", before: 30 },
  { label: "Kickoff: outline, owners, page limits", before: 28 },
  { label: "Request partner letters and commitments", before: 25 },
  { label: "Draft logic model and evaluation section", before: 20 },
  { label: "First full narrative draft", before: 15 },
  { label: "Budget and budget justification draft", before: 14 },
  { label: "Internal review (red team)", before: 10 },
  { label: "Final narrative and budget", before: 6 },
  { label: "Collect signed letters and attachments", before: 5 },
  { label: "Final compliance check against the notice (NOFO)", before: 4 },
  { label: "Upload, validate and submit", before: SUBMIT_BUFFER },
];

const STATE: TemplateTask[] = [
  { label: "Confirm registrations and portal access", before: 20 },
  { label: "Kickoff: outline, owners, page limits", before: 18 },
  { label: "Request partner letters", before: 16 },
  { label: "First full narrative draft", before: 11 },
  { label: "Budget and budget narrative draft", before: 10 },
  { label: "Internal review", before: 7 },
  { label: "Final narrative, budget and attachments", before: 4 },
  { label: "Submit in the portal", before: SUBMIT_BUFFER },
];

const FOUNDATION: TemplateTask[] = [
  { label: "Call or email the program officer", before: 15 },
  { label: "Kickoff: outline and owners", before: 14 },
  { label: "First draft of the proposal", before: 9 },
  { label: "Budget and attachments (audit, 990, board list)", before: 8 },
  { label: "Internal review", before: 5 },
  { label: "Final edits and sign-off", before: 3 },
  { label: "Submit", before: SUBMIT_BUFFER },
];

export const TEMPLATES: Record<FunderType, TemplateTask[]> = {
  federal: FEDERAL,
  state: STATE,
  local: STATE,
  foundation: FOUNDATION,
  corporate: FOUNDATION,
};

let seq = 0;
const tid = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Builds the task list for a deadline. A task whose ideal date has already passed is set to
 * today and marked compressed, so the team sees the squeeze before deciding to go.
 */
export function buildPlan(type: FunderType, deadline: string, todayIso: string, owner = ""): PlanTask[] {
  return TEMPLATES[type].map((t) => {
    const ideal = workingDaysBefore(deadline, t.before);
    const compressed = ideal < todayIso;
    return { id: tid(), label: t.label, due: compressed ? todayIso : ideal, owner, done: false, compressed };
  });
}

/** Moves open tasks when the deadline changes, keeping each task's distance from it. */
export function shiftPlan(tasks: PlanTask[], type: FunderType, oldDeadline: string, newDeadline: string, todayIso: string): PlanTask[] {
  const fresh = buildPlan(type, newDeadline, todayIso);
  return tasks.map((t) => {
    if (t.done) return t;
    const match = fresh.find((f) => f.label === t.label);
    return match ? { ...t, due: match.due, compressed: match.compressed } : t;
  });
}

export function planProgress(tasks: PlanTask[], todayIso: string) {
  const done = tasks.filter((t) => t.done).length;
  const late = tasks.filter((t) => !t.done && t.due < todayIso).length;
  const compressed = tasks.filter((t) => t.compressed && !t.done).length;
  return { done, total: tasks.length, late, compressed };
}
