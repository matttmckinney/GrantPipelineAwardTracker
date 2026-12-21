// The records this tool keeps. Everything is plain JSON so it can live in one Postgres
// jsonb column per record and be tested without a database.

export type FunderType = "federal" | "state" | "foundation" | "corporate" | "local";

export const FUNDER_TYPES: { id: FunderType; label: string }[] = [
  { id: "federal", label: "Federal" },
  { id: "state", label: "State or pass-through" },
  { id: "foundation", label: "Foundation" },
  { id: "corporate", label: "Corporate" },
  { id: "local", label: "Local government or community" },
];

export type Stage = "prospect" | "qualifying" | "writing" | "submitted" | "awarded" | "declined" | "passed";

export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: "prospect", label: "Prospect", hint: "Worth a look. Not yet checked." },
  { id: "qualifying", label: "Qualifying", hint: "Running the gate and the score." },
  { id: "writing", label: "Writing", hint: "Go decision made. Plan in motion." },
  { id: "submitted", label: "Submitted", hint: "Waiting on the funder." },
  { id: "awarded", label: "Awarded", hint: "Won. Terms and calendar tracked." },
  { id: "declined", label: "Declined", hint: "Funder said no." },
  { id: "passed", label: "Not pursued", hint: "We chose not to apply." },
];

export const OPEN_STAGES: Stage[] = ["prospect", "qualifying", "writing", "submitted"];

export type GateAnswer = "yes" | "no" | "unsure" | "";

export type Ratings = Partial<Record<CriterionId, number>>;
export type CriterionId = "mission" | "competitive" | "value" | "capacity" | "relationship" | "strategic";

export interface Decision {
  verdict: "go" | "discuss" | "nogo";
  by: string;
  at: string; // ISO date-time
  reason: string;
  score: number;
}

export interface PlanTask {
  id: string;
  label: string;
  due: string; // YYYY-MM-DD
  owner: string;
  done: boolean;
  compressed?: boolean; // its ideal date had already passed when the plan was built
}

export type Frequency = "monthly" | "quarterly" | "semiannual" | "annual" | "none";

export interface BudgetLine {
  category: string;
  amount: number;
}

export interface AwardTerms {
  awardNumber: string;
  amount: number;
  start: string; // YYYY-MM-DD
  end: string;
  federal: boolean;
  subaward: boolean; // received through a pass-through entity
  passThrough: string;
  indirect: "negotiated" | "deminimis" | "none";
  indirectRate: number; // percent
  matchRequired: number; // dollars
  financialFrequency: Frequency;
  financialDaysAfter: number;
  performanceFrequency: Frequency;
  performanceDaysAfter: number;
  periodBasis: "calendar" | "award"; // calendar quarters, or periods counted from the start date
  finalDaysAfter: number; // used for non-federal awards; federal is fixed by 2 CFR 200.344
  traceCode: string; // funder segment of the Trace Key, e.g. SCC
  programCode: string; // optional program segment, e.g. WTC
  budget: BudgetLine[];
  extraDates: { id: string; label: string; date: string }[];
}

export interface SpendUpdate {
  id: string;
  asOf: string;
  spent: number;
  match: number;
  note: string;
}

export interface LogEntry {
  id: string;
  at: string;
  by: string;
  text: string;
}

export interface Grant {
  id: string;
  title: string;
  funder: string;
  funderType: FunderType;
  program: string;
  amount: number; // requested
  deadline: string; // full application deadline
  loiDeadline: string;
  url: string;
  matchPct: number;
  owner: string;
  notes: string;
  stage: Stage;
  gate: Record<string, GateAnswer>;
  ratings: Ratings;
  estHours: number;
  decision?: Decision;
  tasks: PlanTask[];
  award?: AwardTerms;
  done: Record<string, string>; // obligation key -> date marked done
  spend: SpendUpdate[];
  log: LogEntry[];
  createdAt: string;
  updatedAt: string;
  touchedAt: string; // last time someone worked on it (for the 90-day prospect review)
}

export interface OrgSettings {
  hourlyRate: number; // loaded cost of one staff hour spent applying
  samExpires: string; // the organization's SAM.gov registration expiry
  uei: string;
  fiscalYearStart: number; // month 1-12
  federalSpendThisYear: number; // optional manual entry for the Single Audit note
  reminderEmails: boolean;
}

export const DEFAULT_SETTINGS: OrgSettings = {
  hourlyRate: 55,
  samExpires: "",
  uei: "",
  fiscalYearStart: 7,
  federalSpendThisYear: 0,
  reminderEmails: true,
};
