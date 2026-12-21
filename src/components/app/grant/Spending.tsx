"use client";

import { useState } from "react";
import { useStore } from "../store";
import { NumberField, pct } from "../ui";
import { pace, PACE_TOLERANCE } from "@/lib/grants/pace";
import { money, newId } from "@/lib/grants/model";
import { fmtDate } from "@/lib/grants/dates";
import type { AwardTerms, Grant } from "@/lib/grants/types";

export function Spending({ g }: { g: Grant }) {
  const { update, today } = useStore();
  const [asOf, setAsOf] = useState(today);
  const [spent, setSpent] = useState(0);
  const [match, setMatch] = useState(0);
  const [note, setNote] = useState("");
  const t = g.award;
  if (!t) return <div className="panel empty"><p style={{ margin: "0 auto" }}>Spending is tracked once the grant is awarded.</p></div>;
  const p = pace(g, today);
  const setBudget = (budget: AwardTerms["budget"]) => update(g.id, (cur) => ({ award: { ...(cur.award as AwardTerms), budget } }));
  const budgetTotal = t.budget.reduce((a, b) => a + b.amount, 0);
  const updates = [...g.spend].sort((a, b) => b.asOf.localeCompare(a.asOf));

  return (
    <div className="two" style={{ gap: 18 }}>
      <div>
        <div className="panel">
          <h3>Spending pace</h3>
          {!p || p.status === "none" ? (
            <p className="note">Add the first spending update to compare spending with time elapsed.</p>
          ) : (
            <>
              <p style={{ fontSize: 15 }}>
                As of {fmtDate(p.asOf)}, <b>{pct(p.spentPct)}</b> of the award is spent and <b>{pct(p.elapsedPct)}</b> of the time has passed.{" "}
                <span className={`pill ${p.status}`}>{p.status === "on" ? "On pace" : p.status === "behind" ? "Behind pace" : "Ahead of pace"}</span>
              </p>
              <div className="pacebar" aria-hidden="true"><div className="f" style={{ width: `${Math.min(100, p.spentPct)}%` }} /><div className="t" style={{ left: `${p.elapsedPct}%` }} /></div>
              <div className="gscale"><span>Spent (bar) against time gone (line)</span><span>Flags at ±{PACE_TOLERANCE} points</span></div>
              <p className="note" style={{ marginTop: 10 }}>
                {money(p.remaining)} left{p.monthlyNeeded ? `, about ${money(p.monthlyNeeded)} a month to spend it by ${fmtDate(t.end)}` : ""}.
                {p.status === "behind" && " Underspending can mean returned funds and a weaker renewal. Check hiring, start-up delays, or whether a budget change or extension is needed."}
                {p.status === "ahead" && " Spending ahead of time can leave the last months unfunded. Check for costs charged to the wrong award."}
              </p>
              {p.matchPct !== null && (
                <>
                  <h4 style={{ marginTop: 16 }}>Match</h4>
                  <p className="note">
                    {money(updates[0]?.match ?? 0)} of {money(t.matchRequired)} required ({pct(p.matchPct)}). <span className={`pill ${p.matchStatus}`}>{p.matchStatus === "short" ? "Behind on match" : "On track"}</span>
                  </p>
                  <div className="pacebar" aria-hidden="true"><div className="f" style={{ width: `${Math.min(100, p.matchPct)}%` }} /><div className="t" style={{ left: `${p.elapsedPct}%` }} /></div>
                </>
              )}
            </>
          )}
        </div>
        <div className="panel">
          <h3>Add a spending update</h3>
          <p className="note">Totals to date from your books, usually at each report.</p>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              update(g.id, (cur) => ({ spend: [...cur.spend, { id: newId("s"), asOf, spent, match, note: note.trim() }] }), `Spending update as of ${asOf}: ${money(spent)} spent${match ? `, ${money(match)} match` : ""}`);
              setSpent(0);
              setMatch(0);
              setNote("");
            }}
          >
            <div><label htmlFor="sp-asof">As of</label><input id="sp-asof" type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></div>
            <div><label htmlFor="sp-spent">Spent to date (award funds)</label><NumberField id="sp-spent" prefix="$" value={spent} onChange={setSpent} /></div>
            <div><label htmlFor="sp-match">Match to date</label><NumberField id="sp-match" prefix="$" value={match} onChange={setMatch} /></div>
            <div><label htmlFor="sp-note">Note</label><input id="sp-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Q2 financial report" /></div>
            <div className="w"><button className="pri sm" type="submit" disabled={!asOf}>Save update</button></div>
          </form>
          {updates.length > 0 && (
            <table style={{ marginTop: 14 }}>
              <thead><tr><th>As of</th><th className="num">Spent</th><th className="num">Match</th><th>Note</th><th /></tr></thead>
              <tbody>
                {updates.map((s) => (
                  <tr key={s.id}>
                    <td>{fmtDate(s.asOf)}</td><td className="num">{money(s.spent)}</td><td className="num">{money(s.match)}</td><td className="note">{s.note}</td>
                    <td><button className="xs" aria-label="Remove update" onClick={() => update(g.id, (cur) => ({ spend: cur.spend.filter((x) => x.id !== s.id) }))}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="panel">
        <h3>Approved budget</h3>
        <p className="note">The categories from the approved budget, so changes can be checked against the prior-approval rules.</p>
        <table>
          <thead><tr><th>Category</th><th className="num">Amount</th><th className="num">Share</th><th /></tr></thead>
          <tbody>
            {t.budget.map((b, i) => (
              <tr key={i}>
                <td><input aria-label="Category" value={b.category} onChange={(e) => setBudget(t.budget.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))} /></td>
                <td style={{ width: 150 }}><NumberField prefix="$" value={b.amount} onChange={(amount) => setBudget(t.budget.map((x, j) => (j === i ? { ...x, amount } : x)))} /></td>
                <td className="num">{budgetTotal ? pct((b.amount / budgetTotal) * 100) : "–"}</td>
                <td><button className="xs" aria-label="Remove line" onClick={() => setBudget(t.budget.filter((_, j) => j !== i))}>×</button></td>
              </tr>
            ))}
            <tr><td><b>Total</b></td><td className="num"><b>{money(budgetTotal)}</b></td><td className="num note">{t.amount && budgetTotal !== t.amount ? `Award is ${money(t.amount)}` : ""}</td><td /></tr>
          </tbody>
        </table>
        <div className="tools" style={{ marginTop: 10 }}>
          <button className="sm" onClick={() => setBudget([...t.budget, { category: "", amount: 0 }])}>Add a line</button>
          {t.budget.length === 0 && (
            <button className="sm" onClick={() => setBudget(["Personnel", "Fringe benefits", "Travel", "Equipment", "Supplies", "Contractual", "Other", "Indirect costs"].map((category) => ({ category, amount: 0 })))}>
              Use the federal (SF-424A) categories
            </button>
          )}
        </div>
        <p className="help">Equipment means items of $10,000 or more per unit under the 2024 Uniform Guidance.</p>
      </div>
    </div>
  );
}
