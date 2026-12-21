"use client";

import Link from "@/components/Go";
import { useMemo, useState } from "react";
import { useStore } from "@/components/app/store";
import { NewGrant } from "@/components/app/NewGrant";
import { dashboard, money } from "@/lib/grants/model";
import { KIND_LABEL } from "@/lib/grants/compliance";
import { bandHistory, needsReview } from "@/lib/grants/scoring";
import { daysBetween, fmtDate } from "@/lib/grants/dates";
import { pct } from "@/components/app/ui";

const STATUS_LABEL = { overdue: "Overdue", soon: "Due soon", upcoming: "Upcoming", done: "Done" };

export default function Dashboard() {
  const { grants, settings, today, me } = useStore();
  const d = useMemo(() => dashboard(grants, settings, today), [grants, settings, today]);
  const [adding, setAdding] = useState<"" | "opp" | "award">("");
  const hist = useMemo(() => bandHistory(grants), [grants]);
  const stale = grants.filter((g) => needsReview(g, today));
  const next30 = d.obligations.filter((o) => o.status !== "done" && o.date >= today && daysBetween(today, o.date) <= 30);
  const samDays = settings.samExpires ? daysBetween(today, settings.samExpires) : null;
  const maxStage = Math.max(1, ...d.byStage.map((s) => s.amount));

  return (
    <>
      <div className="apphead">
        <div>
          <div className="crumbs">{me.org}</div>
          <h1>Dashboard</h1>
        </div>
        <div className="tools">
          <button className="pri sm" onClick={() => setAdding("opp")}>New opportunity</button>
          <button className="sm" onClick={() => setAdding("award")}>Add an existing award</button>
        </div>
      </div>
      {adding && <NewGrant award={adding === "award"} onClose={() => setAdding("")} />}

      {grants.length === 0 && !adding && (
        <div className="panel empty">
          <h3>Start with your next deadline</h3>
          <p style={{ margin: "0 auto 16px" }}>Add an opportunity you&apos;re weighing, or an award you already hold so its reports land on the calendar.</p>
          <div className="tools" style={{ justifyContent: "center" }}>
            <button className="pri" onClick={() => setAdding("opp")}>New opportunity</button>
            <button onClick={() => setAdding("award")}>Add an existing award</button>
            <Link className="btn" href="/app/settings">Set your SAM.gov date and hourly rate</Link>
          </div>
        </div>
      )}

      <div className="kpis">
        <div className="fig hot"><div className="n">{money(d.weighted, true)}</div><div className="t">Weighted pipeline (amount × win chance)</div></div>
        <div className="fig"><div className="n">{money(d.requested, true)}</div><div className="t">Requested in {d.open.length} open {d.open.length === 1 ? "opportunity" : "opportunities"}</div></div>
        <div className="fig"><div className="n">{d.winRate === null ? "–" : pct(d.winRate * 100)}</div><div className="t">Win rate ({d.awarded.length} of {d.decided.length} decided)</div></div>
        <div className="fig"><div className="n">{money(d.activeAwardTotal, true)}</div><div className="t">{d.activeAwards.length} active {d.activeAwards.length === 1 ? "award" : "awards"}</div></div>
      </div>

      {samDays !== null && samDays <= 60 && (
        <p className={`callout ${samDays < 0 ? "bad" : "warn"}`}>
          SAM.gov registration {samDays < 0 ? `expired ${fmtDate(settings.samExpires)}. Federal applications and payments are blocked until it's renewed.` : `expires ${fmtDate(settings.samExpires)} (${samDays} days). Renewal can take weeks, so start now.`}
        </p>
      )}
      {!settings.samExpires && grants.some((g) => g.funderType === "federal" || g.funderType === "state") && (
        <p className="callout warn">Add your SAM.gov expiry date in <Link href="/app/settings">Settings</Link> so federal deadlines are checked against it.</p>
      )}

      <div className="two" style={{ gap: 18 }}>
        <div className="panel">
          <div className="ph"><h3>Needs attention</h3><Link className="note" href="/app/calendar">Full calendar</Link></div>
          {d.attention.length === 0 && <p className="note">Nothing overdue or due in the next 14 days.</p>}
          <table>
            <tbody>
              {d.attention.slice(0, 10).map((o) => (
                <tr key={o.key}>
                  <td style={{ width: 92 }}><span className={`pill ${o.status}`}>{STATUS_LABEL[o.status]}</span></td>
                  <td>
                    <b style={{ fontWeight: 600 }}>{o.label}</b>
                    <div className="note">{o.grantId ? <Link href={`/app/grant?id=${o.grantId}`}>{o.grantTitle}</Link> : o.grantTitle} · {KIND_LABEL[o.kind]}</div>
                  </td>
                  <td className="num">{fmtDate(o.date, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {d.paces.length > 0 && (
            <>
              <h4 style={{ marginTop: 18 }}>Spending off pace</h4>
              {d.paces.map(({ g, p }) => (
                <p key={g.id} className="note" style={{ margin: "4px 0" }}>
                  <Link href={`/app/grant?id=${g.id}&tab=spending`}>{g.title}</Link>:{" "}
                  {p!.status === "behind" ? `${pct(p!.spentPct)} spent with ${pct(p!.elapsedPct)} of the time gone` : p!.status === "ahead" ? `${pct(p!.spentPct)} spent with only ${pct(p!.elapsedPct)} of the time gone` : ""}
                  {p!.matchStatus === "short" ? `${p!.status === "on" ? "" : "; "}match at ${pct(p!.matchPct)} of required` : ""}
                </p>
              ))}
            </>
          )}
          {stale.length > 0 && (
            <>
              <h4 style={{ marginTop: 18 }}>Prospects to review</h4>
              <p className="note">Untouched for 90 days or more: {stale.map((g, i) => <span key={g.id}>{i ? ", " : ""}<Link href={`/app/grant?id=${g.id}`}>{g.title}</Link></span>)}.</p>
            </>
          )}
        </div>

        <div>
          <div className="panel">
            <div className="ph"><h3>Pipeline by stage</h3><Link className="note" href="/app/pipeline">Open the board</Link></div>
            {d.byStage.map((s) => (
              <div key={s.id} style={{ display: "grid", gridTemplateColumns: "110px minmax(0,1fr) 90px", gap: 10, alignItems: "center", fontSize: 14, margin: "6px 0" }}>
                <span>{s.label} <span className="note">({s.count})</span></span>
                <div style={{ height: 10, background: "var(--card-2)", borderRadius: 999, overflow: "hidden" }}>
                  <div style={{ width: `${(s.amount / maxStage) * 100}%`, height: "100%", background: s.id === "declined" || s.id === "passed" ? "rgba(85,112,98,.35)" : "var(--grad)" }} />
                </div>
                <span className="num">{money(s.amount, true)}</span>
              </div>
            ))}
          </div>
          <div className="panel">
            <h3>Next 30 days</h3>
            {next30.length === 0 && <p className="note">No dates in the next 30 days.</p>}
            {next30.slice(0, 8).map((o) => (
              <p key={o.key} style={{ margin: "6px 0", fontSize: 14 }}>
                <span className="mono note" style={{ display: "inline-block", width: 64 }}>{fmtDate(o.date, false)}</span> {o.label} <span className="note">· {o.grantTitle}</span>
              </p>
            ))}
          </div>
          <div className="panel">
            <h3>Is the score predicting wins?</h3>
            {d.decided.length < 10 ? (
              <p className="note">After 10 decided applications ({d.decided.length} so far), this shows the win rate for each score band so you can tune the 3.5 and 2.8 thresholds. Hours estimated on applications this year: {d.hoursThisYear}.</p>
            ) : (
              <table>
                <thead><tr><th>Score band</th><th className="num">Decided</th><th className="num">Won</th><th className="num">Win rate</th></tr></thead>
                <tbody>
                  {([["go", "Go (3.5+)"], ["discuss", "Discuss (2.8 to 3.4)"], ["nogo", "No-go (under 2.8)"]] as const).map(([k, l]) => (
                    <tr key={k}><td>{l}</td><td className="num">{hist[k].decided}</td><td className="num">{hist[k].wins}</td><td className="num">{hist[k].decided ? pct((hist[k].wins / hist[k].decided) * 100) : "–"}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
