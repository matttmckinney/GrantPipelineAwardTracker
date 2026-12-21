"use client";

import { useStore } from "../store";
import { Field, NumberField, TextField, download, pct } from "../ui";
import { awardObligations, finalDueDays, obligationStatus, KIND_LABEL, PRIOR_APPROVAL, DE_MINIMIS_RATE } from "@/lib/grants/compliance";
import { defaultAward, money, newId, suggestTraceCode } from "@/lib/grants/model";
import { fmtDate } from "@/lib/grants/dates";
import { toIcs } from "@/lib/grants/ics";
import { pace } from "@/lib/grants/pace";
import type { AwardTerms, Frequency, Grant } from "@/lib/grants/types";

const FREQ: { id: Frequency; label: string }[] = [
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
  { id: "semiannual", label: "Every 6 months" },
  { id: "annual", label: "Yearly" },
  { id: "none", label: "None until the final report" },
];
const STATUS = { overdue: "Overdue", soon: "Due soon", upcoming: "Upcoming", done: "Done" };

export function Award({ g }: { g: Grant }) {
  const { update, today, grants } = useStore();
  if (!g.award) {
    return (
      <div className="panel empty">
        <h3>{g.stage === "awarded" ? "Enter the award terms" : "Not awarded yet"}</h3>
        <p style={{ margin: "0 auto 16px" }}>When the funder says yes, enter the terms from the award letter. Every report, closeout and renewal date is worked out from them.</p>
        <button className="pri" onClick={() => update(g.id, { stage: "awarded", award: defaultAward(g, today) }, "Marked as awarded")}>Mark as awarded and enter terms</button>
      </div>
    );
  }
  const t = g.award;
  const set = (p: Partial<AwardTerms>) => update(g.id, (cur) => ({ award: { ...(cur.award as AwardTerms), ...p } }));
  const obs = awardObligations(g).sort((a, b) => a.date.localeCompare(b.date));
  const toggle = (key: string, done: boolean, label: string) =>
    update(
      g.id,
      (cur) => {
        const d = { ...cur.done };
        if (done) d[key] = today;
        else delete d[key];
        return { done: d };
      },
      done ? `Done: ${label}` : undefined,
    );
  const indirectNote = t.indirect === "deminimis" && t.indirectRate !== DE_MINIMIS_RATE ? `The de minimis rate is ${DE_MINIMIS_RATE}% for federal awards made on or after Oct 1, 2024.` : undefined;
  const p = pace(g, today);

  return (
    <>
      <div className="kpis">
        <div className="fig hot"><div className="n">{money(t.amount, true)}</div><div className="t">Award {t.awardNumber && `· ${t.awardNumber}`}</div></div>
        <div className="fig"><div className="n" style={{ fontSize: 24 }}>{fmtDate(t.start, false) || "–"} to {fmtDate(t.end, false) || "–"}</div><div className="t">{t.end ? `Ends ${fmtDate(t.end)}` : "Period of performance"}</div></div>
        <div className="fig"><div className="n">{p ? pct(p.spentPct) : "–"}</div><div className="t">Spent{p && p.status !== "none" ? ` · ${pct(p.elapsedPct)} of time gone` : ""}</div></div>
        <div className="fig"><div className="n mono">{t.traceCode || "–"}</div><div className="t">Trace funder code</div></div>
      </div>

      <div className="two" style={{ gap: 18 }}>
        <div className="panel form">
          <div className="w ph" style={{ marginBottom: 0 }}><h3>Award terms</h3><span className="note">From the award letter or agreement</span></div>
          <Field label="Award number" htmlFor="aw-num"><TextField id="aw-num" value={t.awardNumber} onChange={(awardNumber) => set({ awardNumber })} /></Field>
          <Field label="Award amount" htmlFor="aw-amt"><NumberField id="aw-amt" prefix="$" value={t.amount} onChange={(amount) => set({ amount })} /></Field>
          <Field label="Start date" htmlFor="aw-start"><input id="aw-start" type="date" value={t.start} onChange={(e) => set({ start: e.target.value })} /></Field>
          <Field label="End date" htmlFor="aw-end"><input id="aw-end" type="date" value={t.end} onChange={(e) => set({ end: e.target.value })} /></Field>
          <Field label="Federal money?" htmlFor="aw-fed" help="Includes federal funds passed through a state or another organization.">
            <select id="aw-fed" value={t.federal ? "yes" : "no"} onChange={(e) => set({ federal: e.target.value === "yes" })}>
              <option value="yes">Yes, federal funds</option>
              <option value="no">No</option>
            </select>
          </Field>
          {t.federal ? (
            <Field label="Received as" htmlFor="aw-sub" help={`Final reports due ${finalDueDays(t)} days after the end date.`}>
              <select id="aw-sub" value={t.subaward ? "sub" : "prime"} onChange={(e) => set({ subaward: e.target.value === "sub" })}>
                <option value="prime">Direct award from the agency</option>
                <option value="sub">Subaward through a pass-through entity</option>
              </select>
            </Field>
          ) : (
            <Field label="Final report due (days after the end date)" htmlFor="aw-final"><NumberField id="aw-final" value={t.finalDaysAfter} onChange={(finalDaysAfter) => set({ finalDaysAfter })} /></Field>
          )}
          {t.federal && t.subaward && <Field label="Pass-through entity" htmlFor="aw-pte" wide><TextField id="aw-pte" value={t.passThrough} onChange={(passThrough) => set({ passThrough })} placeholder="e.g. State Department of Education" /></Field>}
          <Field label="Financial reports" htmlFor="aw-ff">
            <select id="aw-ff" value={t.financialFrequency} onChange={(e) => set({ financialFrequency: e.target.value as Frequency })}>{FREQ.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          </Field>
          <Field label="Due (days after each period)" htmlFor="aw-fd"><NumberField id="aw-fd" value={t.financialDaysAfter} onChange={(financialDaysAfter) => set({ financialDaysAfter })} /></Field>
          <Field label="Progress reports" htmlFor="aw-pf">
            <select id="aw-pf" value={t.performanceFrequency} onChange={(e) => set({ performanceFrequency: e.target.value as Frequency })}>{FREQ.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          </Field>
          <Field label="Due (days after each period)" htmlFor="aw-pd"><NumberField id="aw-pd" value={t.performanceDaysAfter} onChange={(performanceDaysAfter) => set({ performanceDaysAfter })} /></Field>
          <Field label="Reporting periods" htmlFor="aw-basis" wide help="Most federal reports follow calendar quarters (ending Mar 31, Jun 30, Sep 30, Dec 31). Many foundations count from the award start.">
            <select id="aw-basis" value={t.periodBasis} onChange={(e) => set({ periodBasis: e.target.value as AwardTerms["periodBasis"] })}>
              <option value="calendar">Calendar periods</option>
              <option value="award">Counted from the start date</option>
            </select>
          </Field>
          <Field label="Indirect costs" htmlFor="aw-ind" help={indirectNote}>
            <select id="aw-ind" value={t.indirect} onChange={(e) => { const indirect = e.target.value as AwardTerms["indirect"]; set({ indirect, indirectRate: indirect === "deminimis" ? DE_MINIMIS_RATE : indirect === "none" ? 0 : t.indirectRate }); }}>
              <option value="negotiated">Negotiated rate</option>
              <option value="deminimis">De minimis rate</option>
              <option value="none">None allowed</option>
            </select>
          </Field>
          <Field label="Indirect rate (%)" htmlFor="aw-rate"><NumberField id="aw-rate" value={t.indirectRate} onChange={(indirectRate) => set({ indirectRate })} /></Field>
          <Field label="Match required ($)" htmlFor="aw-match"><NumberField id="aw-match" prefix="$" value={t.matchRequired} onChange={(matchRequired) => set({ matchRequired })} /></Field>
          <Field label="Trace funder code" htmlFor="aw-code" help={<>The funder segment of your Trace Key. TRACE uses it to show cost and outcomes for this award.{!t.traceCode && g.funder ? <> Suggested: <button className="linkish" onClick={() => set({ traceCode: suggestTraceCode(g.funder) })}>{suggestTraceCode(g.funder)}</button></> : null}</>}>
            <TextField id="aw-code" value={t.traceCode} onChange={(traceCode) => set({ traceCode: traceCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) })} placeholder="e.g. SCC" />
          </Field>
          <Field label="Other dates in the agreement" wide>
            {t.extraDates.map((x) => (
              <div key={x.id} className="tools" style={{ flexWrap: "nowrap", marginBottom: 6 }}>
                <input aria-label="Date" type="date" value={x.date} onChange={(e) => set({ extraDates: t.extraDates.map((y) => (y.id === x.id ? { ...y, date: e.target.value } : y)) })} style={{ width: 170 }} />
                <input aria-label="What is due" value={x.label} onChange={(e) => set({ extraDates: t.extraDates.map((y) => (y.id === x.id ? { ...y, label: e.target.value } : y)) })} placeholder="e.g. Site visit, data submission" />
                <button className="xs" aria-label="Remove date" onClick={() => set({ extraDates: t.extraDates.filter((y) => y.id !== x.id) })}>×</button>
              </div>
            ))}
            <button className="sm" onClick={() => set({ extraDates: [...t.extraDates, { id: newId("d"), label: "", date: "" }] })}>Add a date</button>
          </Field>
        </div>

        <div>
          <div className="panel">
            <div className="ph">
              <h3>Compliance calendar</h3>
              <button className="sm" disabled={!obs.length} onClick={() => download(`${g.title || "award"} dates.ics`.replace(/[^\w. -]/g, ""), toIcs(obs.filter((o) => !g.done[o.key]), `${g.title} award dates`), "text/calendar")}>Add to my calendar (.ics)</button>
            </div>
            {!obs.length && <p className="note">Enter the start and end dates to build the calendar.</p>}
            <table>
              <tbody>
                {obs.map((o) => {
                  const st = obligationStatus(o, grants, today);
                  return (
                    <tr key={o.key}>
                      <td style={{ width: 30 }}><input type="checkbox" aria-label={`Done: ${o.label}`} checked={st === "done"} onChange={(e) => toggle(o.key, e.target.checked, o.label)} /></td>
                      <td>
                        <span style={{ textDecoration: st === "done" ? "line-through" : undefined }}>{o.label}</span>
                        <div className="note">{KIND_LABEL[o.kind]}{o.periodEnd && o.kind !== "final" ? ` · period ending ${fmtDate(o.periodEnd)}` : ""}{o.rule ? ` · ${o.rule}` : ""}</div>
                      </td>
                      <td className="num">{fmtDate(o.date)}</td>
                      <td style={{ width: 92 }}><span className={`pill ${st}`}>{STATUS[st]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {t.federal && (
            <div className="panel">
              <h3>Ask before you change</h3>
              <p className="note">Under 2 CFR 200.308 these changes usually need the agency&apos;s prior approval. Check your award terms; agencies can waive or add requirements.</p>
              <ul className="rules">{PRIOR_APPROVAL.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
