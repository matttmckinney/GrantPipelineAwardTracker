"use client";

import Link from "@/components/Go";
import { useState } from "react";
import { useStore } from "@/components/app/store";
import { NewGrant } from "@/components/app/NewGrant";
import { download, pct } from "@/components/app/ui";
import { awardObligations, obligationStatus, SINGLE_AUDIT_THRESHOLD } from "@/lib/grants/compliance";
import { money, traceKeyCsv } from "@/lib/grants/model";
import { pace } from "@/lib/grants/pace";
import { daysBetween, fmtDate } from "@/lib/grants/dates";

export default function Awards() {
  const { grants, today, settings } = useStore();
  const [adding, setAdding] = useState(false);
  const [past, setPast] = useState(false);
  const awards = grants.filter((g) => g.stage === "awarded" && g.award).sort((a, b) => (a.award!.end || "").localeCompare(b.award!.end || ""));
  const active = awards.filter((g) => !g.award!.end || g.award!.end >= today || awardObligations(g).some((o) => obligationStatus(o, grants, today) !== "done" && o.kind === "final"));
  const shown = past ? awards : active;
  const fedTotal = awards.filter((g) => g.award!.federal && g.award!.end >= today).reduce((a, g) => a + g.award!.amount, 0);
  const missingCodes = awards.filter((g) => !g.award!.traceCode).length;

  return (
    <>
      <div className="apphead">
        <div><div className="crumbs">Awards</div><h1>Awards and compliance</h1></div>
        <div className="tools">
          <button className="sm" disabled={!awards.length} onClick={() => download("trace-key-funders.csv", traceKeyCsv(grants), "text/csv")} title="Funder codes for your TRACE Trace Key">Export funder codes for TRACE (.csv)</button>
          <button className="pri sm" onClick={() => setAdding(true)}>Add an existing award</button>
        </div>
      </div>
      {adding && <NewGrant award onClose={() => setAdding(false)} />}
      {(settings.federalSpendThisYear >= SINGLE_AUDIT_THRESHOLD || fedTotal >= SINGLE_AUDIT_THRESHOLD) && (
        <p className="callout warn">
          {settings.federalSpendThisYear >= SINGLE_AUDIT_THRESHOLD
            ? `Federal spending this fiscal year is ${money(settings.federalSpendThisYear)}. At $1,000,000 or more, a Single Audit is required (2 CFR 200.501).`
            : `Active federal awards total ${money(fedTotal)}. If you spend $1,000,000 or more of federal funds in a fiscal year, a Single Audit is required (2 CFR 200.501). Track spending in Settings.`}
        </p>
      )}
      {missingCodes > 0 && <p className="callout">{missingCodes} {missingCodes === 1 ? "award has" : "awards have"} no Trace funder code yet. Add one on the award so TRACE can show cost and outcomes per funder.</p>}
      <div className="panel scroll">
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}><input type="checkbox" checked={past} onChange={(e) => setPast(e.target.checked)} /> Include closed-out awards</label>
        <table>
          <thead><tr><th>Award</th><th>Code</th><th className="num">Amount</th><th>Period</th><th>Next due</th><th>Spending</th><th>Match</th></tr></thead>
          <tbody>
            {shown.map((g) => {
              const t = g.award!;
              const next = awardObligations(g).map((o) => ({ ...o, st: obligationStatus(o, grants, today) })).filter((o) => o.st !== "done").sort((a, b) => a.date.localeCompare(b.date))[0];
              const p = pace(g, today);
              return (
                <tr key={g.id}>
                  <td><Link href={`/app/grant?id=${g.id}&tab=award`}><b style={{ fontWeight: 600 }}>{g.title}</b></Link><div className="note">{g.funder}{t.federal ? ` · federal${t.subaward ? " subaward" : ""}` : ""}</div></td>
                  <td className="mono">{t.traceCode || <span className="note">none</span>}</td>
                  <td className="num">{money(t.amount)}</td>
                  <td>{fmtDate(t.start, false)} to {fmtDate(t.end)}{t.end && t.end >= today && <div className="note">{daysBetween(today, t.end)} days left</div>}</td>
                  <td>{next ? <><span className={`pill ${next.st}`}>{fmtDate(next.date, false)}</span><div className="note">{next.label}</div></> : <span className="note">All done</span>}</td>
                  <td>{p && p.status !== "none" ? <><span className={`pill ${p.status}`}>{p.status === "on" ? "On pace" : p.status === "behind" ? "Behind" : "Ahead"}</span><div className="note">{pct(p.spentPct)} spent · {pct(p.elapsedPct)} time</div></> : <span className="note">No update yet</span>}</td>
                  <td>{t.matchRequired ? (p?.matchPct !== null && p?.matchPct !== undefined ? <span className={`pill ${p.matchStatus}`}>{pct(p.matchPct)}</span> : <span className="note">{money(t.matchRequired)} required</span>) : <span className="note">None</span>}</td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={7} className="note">No awards yet. Move a won opportunity to Awarded, or add an award you already hold.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="note">The funder code export lists one row per award (code, funder, award number, dates, amount). Add the codes to your Trace Key in TRACE so the ledger can show cost per outcome by funder.</p>
    </>
  );
}
