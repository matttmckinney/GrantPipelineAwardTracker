"use client";

import Link from "@/components/Go";
import { useMemo, useState } from "react";
import { useStore } from "@/components/app/store";
import { allObligations, obligationStatus, KIND_LABEL, type ObligationKind } from "@/lib/grants/compliance";
import { addMonths, fmtDate, toDate } from "@/lib/grants/dates";
import { toIcs } from "@/lib/grants/ics";
import { DEMO } from "@/lib/nav";
import { download } from "@/components/app/ui";

const STATUS = { overdue: "Overdue", soon: "Due soon", upcoming: "Upcoming", done: "Done" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Calendar() {
  const { grants, settings, today, update } = useStore();
  const [view, setView] = useState<"list" | "month">("list");
  const [kind, setKind] = useState<"" | ObligationKind>("");
  const [showDone, setShowDone] = useState(false);
  const [month, setMonth] = useState(today.slice(0, 7) + "-01");
  const items = useMemo(
    () => allObligations(grants, settings).map((o) => ({ ...o, status: obligationStatus(o, grants, today) })).filter((o) => !kind || o.kind === kind),
    [grants, settings, today, kind],
  );
  const list = items.filter((o) => showDone || o.status !== "done");
  const toggle = (o: (typeof items)[number]) => {
    if (!o.grantId) return;
    if (o.kind === "task") {
      const tid = o.key.split(":task:")[1];
      update(o.grantId, (g) => ({ tasks: g.tasks.map((t) => (t.id === tid ? { ...t, done: !t.done } : t)) }), `Done: ${o.label}`);
      return;
    }
    const done = o.status !== "done";
    update(o.grantId, (g) => {
      const d = { ...g.done };
      if (done) d[o.key] = today;
      else delete d[o.key];
      return { done: d };
    }, done ? `Done: ${o.label}` : undefined);
  };

  // Group the list by month.
  const groups = new Map<string, typeof list>();
  for (const o of list) {
    const k = o.status === "overdue" ? "Overdue" : `${MONTHS[toDate(o.date).getUTCMonth()]} ${o.date.slice(0, 4)}`;
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }

  // Month grid.
  const first = toDate(month);
  const startPad = first.getUTCDay();
  const daysIn = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((startPad + daysIn) / 7) * 7 }, (_, i) => {
    const day = i - startPad + 1;
    return day >= 1 && day <= daysIn ? `${month.slice(0, 8)}${String(day).padStart(2, "0")}` : "";
  });

  return (
    <>
      <div className="apphead">
        <div><div className="crumbs">Calendar</div><h1>Every date, every grant</h1></div>
        <div className="tools">
          <select aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value as ObligationKind | "")} style={{ width: "auto" }}>
            <option value="">All types</option>
            {(Object.keys(KIND_LABEL) as ObligationKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
          <div className="tabs" role="tablist" style={{ margin: 0 }}>
            <button role="tab" aria-selected={view === "list"} className="sm" onClick={() => setView("list")}>List</button>
            <button role="tab" aria-selected={view === "month"} className="sm" onClick={() => setView("month")}>Month</button>
          </div>
          {DEMO ? (
            <button className="sm" onClick={() => download("grant-deadlines.ics", toIcs(allObligations(grants, settings)), "text/calendar")}>Download all (.ics)</button>
          ) : (
            <a className="btn sm" href="/api/data/calendar" download>Download all (.ics)</a>
          )}
        </div>
      </div>
      <p className="note" style={{ marginTop: -8 }}>Award reports and closeout, open application tasks and deadlines, and your SAM.gov renewal. Tick an item when it&apos;s done. Reminder emails go out 7 days before each date once email is set up.</p>

      {view === "list" ? (
        <div className="panel">
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show done</label>
          {list.length === 0 && <p className="note">Nothing here yet. Dates appear when you build an application plan or enter award terms.</p>}
          {[...groups.entries()].map(([k, os]) => (
            <div key={k}>
              <h4 style={{ margin: "18px 0 4px", color: k === "Overdue" ? "var(--bad)" : undefined }}>{k}</h4>
              <table>
                <tbody>
                  {os.map((o) => (
                    <tr key={o.key}>
                      <td style={{ width: 30 }}>{o.grantId && o.kind !== "deadline" && <input type="checkbox" aria-label={`Done: ${o.label}`} checked={o.status === "done"} onChange={() => toggle(o)} />}</td>
                      <td style={{ width: 110 }} className="mono">{fmtDate(o.date)}</td>
                      <td>
                        <span style={{ textDecoration: o.status === "done" ? "line-through" : undefined }}>{o.label}</span>
                        <div className="note">{o.grantId ? <Link href={`/app/grant?id=${o.grantId}&tab=${o.kind === "task" || o.kind === "deadline" ? "plan" : "award"}`}>{o.grantTitle}</Link> : <Link href="/app/settings">{o.grantTitle}</Link>} · {KIND_LABEL[o.kind]}</div>
                      </td>
                      <td style={{ width: 96 }}><span className={`pill ${o.status}`}>{STATUS[o.status]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <div className="ph">
            <button className="sm" onClick={() => setMonth(addMonths(month, -1))}>Previous</button>
            <h3>{MONTHS[first.getUTCMonth()]} {first.getUTCFullYear()}</h3>
            <button className="sm" onClick={() => setMonth(addMonths(month, 1))}>Next</button>
          </div>
          <div className="month">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="dow">{d}</div>)}
            {cells.map((c, i) => (
              <div key={i} className={`day${c ? "" : " off"}${c === today ? " today" : ""}`}>
                {c && <div className="d">{Number(c.slice(8))}</div>}
                {c && items.filter((o) => o.date === c).map((o) => (
                  <Link key={o.key} href={o.grantId ? `/app/grant?id=${o.grantId}&tab=${o.kind === "task" || o.kind === "deadline" ? "plan" : "award"}` : "/app/settings"} className={`ev ${o.status}`} title={`${o.grantTitle}: ${o.label}`}>
                    {o.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
