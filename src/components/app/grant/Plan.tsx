"use client";

import { useState } from "react";
import { useStore } from "../store";
import { download } from "../ui";
import { buildPlan, planProgress, SUBMIT_BUFFER } from "@/lib/grants/plan";
import { daysBetween, fmtDate, workingDaysBefore, workingDaysBetween } from "@/lib/grants/dates";
import { newId } from "@/lib/grants/model";
import { toIcs } from "@/lib/grants/ics";
import type { Grant, PlanTask } from "@/lib/grants/types";

export function Plan({ g }: { g: Grant }) {
  const { update, today, team } = useStore();
  const [label, setLabel] = useState("");
  const tasks = [...g.tasks].sort((a, b) => a.due.localeCompare(b.due));
  const prog = planProgress(g.tasks, today);
  const setTask = (id: string, p: Partial<PlanTask>, note?: string) => update(g.id, (cur) => ({ tasks: cur.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) }), note);

  if (!g.deadline) return <div className="panel empty"><h3>Add the deadline first</h3><p style={{ margin: "0 auto" }}>The plan is counted backward from the funder&apos;s deadline. Set it on the Details tab.</p></div>;

  if (!g.tasks.length) {
    const preview = buildPlan(g.funderType, g.deadline, today);
    const squeezed = preview.filter((t) => t.compressed).length;
    return (
      <div className="panel">
        <h3>Build the application plan</h3>
        <p className="note">
          {preview.length} tasks from the {g.funderType} template, counted in working days back from {fmtDate(g.deadline)} (weekends and federal holidays skipped). Everything is ready to submit {SUBMIT_BUFFER} working days early, on {fmtDate(workingDaysBefore(g.deadline, SUBMIT_BUFFER))}.
        </p>
        {squeezed > 0 && <p className="callout warn">{squeezed} tasks would already be late. The timeline is compressed: weigh that in the go or no-go decision.</p>}
        <button className="pri" onClick={() => update(g.id, { tasks: buildPlan(g.funderType, g.deadline, today, g.owner) }, "Built the application plan")}>Build the plan</button>
      </div>
    );
  }

  // Timeline strip: from the earliest task (or today) to the deadline.
  const start = [today, ...tasks.map((t) => t.due)].sort()[0];
  const span = Math.max(1, daysBetween(start, g.deadline));
  const at = (d: string) => `${Math.min(100, Math.max(0, (daysBetween(start, d) / span) * 100))}%`;
  const wd = workingDaysBetween(today, g.deadline);

  return (
    <>
      <div className="kpis">
        <div className="fig hot"><div className="n">{wd < 0 ? "Passed" : wd}</div><div className="t">{wd < 0 ? "Deadline" : "Working days to the deadline"}</div></div>
        <div className="fig"><div className="n">{prog.done} / {prog.total}</div><div className="t">Tasks done</div></div>
        <div className={`fig ${prog.late ? "warn" : ""}`}><div className="n">{prog.late}</div><div className="t">Tasks past due</div></div>
        <div className={`fig ${prog.compressed ? "warn" : ""}`}><div className="n">{prog.compressed}</div><div className="t">Compressed (started late)</div></div>
      </div>
      <div className="panel">
        <div className="strip" aria-hidden="true">
          <div className="axis" />
          {tasks.map((t) => <span key={t.id} className={`dot${t.done ? " done" : t.due < today ? " late" : ""}`} style={{ left: at(t.due) }} title={`${fmtDate(t.due)}: ${t.label}`} />)}
          <span className="dot dl" style={{ left: at(g.deadline) }} title={`Deadline ${fmtDate(g.deadline)}`} />
          {today >= start && today <= g.deadline && <span className="today" style={{ left: at(today) }}><span>Today</span></span>}
        </div>
        <div className="gscale"><span>{fmtDate(start)}</span><span>Funder deadline {fmtDate(g.deadline)}</span></div>
        <ul className="tl">
          {tasks.map((t) => (
            <li key={t.id} className={`${t.done ? "done" : ""}${!t.done && t.due < today ? " late" : ""}`}>
              <input type="checkbox" aria-label={`Done: ${t.label}`} checked={t.done} onChange={(e) => setTask(t.id, { done: e.target.checked }, e.target.checked ? `Done: ${t.label}` : undefined)} />
              <input type="date" aria-label="Due" value={t.due} onChange={(e) => setTask(t.id, { due: e.target.value })} style={{ minHeight: 34, padding: "4px 6px", fontSize: 13 }} />
              <span className="lbl">{t.label}{t.compressed && !t.done && <span className="pill discuss" style={{ marginLeft: 8 }}>Compressed</span>}</span>
              <input type="text" aria-label="Owner" list="team-names-plan" placeholder="Owner" value={t.owner} onChange={(e) => setTask(t.id, { owner: e.target.value })} />
              <button className="xs" aria-label={`Remove ${t.label}`} onClick={() => update(g.id, (cur) => ({ tasks: cur.tasks.filter((x) => x.id !== t.id) }))}>×</button>
            </li>
          ))}
        </ul>
        <datalist id="team-names-plan">{team.map((m) => <option key={m.email} value={m.name || m.email} />)}</datalist>
        <form
          className="tools"
          style={{ marginTop: 12, flexWrap: "nowrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!label.trim()) return;
            update(g.id, (cur) => ({ tasks: [...cur.tasks, { id: newId("t"), label: label.trim(), due: workingDaysBefore(g.deadline, SUBMIT_BUFFER + 1), owner: "", done: false }] }));
            setLabel("");
          }}
        >
          <input aria-label="New task" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Add a task (e.g. Board resolution signed)" />
          <button className="sm" type="submit">Add task</button>
        </form>
        <div className="tools" style={{ marginTop: 14 }}>
          <button className="sm" onClick={() => download(`${g.title || "plan"}.ics`.replace(/[^\w. -]/g, ""), toIcs([...g.tasks.filter((t) => !t.done).map((t) => ({ key: `${g.id}:task:${t.id}`, grantId: g.id, grantTitle: g.title, kind: "task" as const, label: t.label, date: t.due })), { key: `${g.id}:deadline`, grantId: g.id, grantTitle: g.title, kind: "deadline" as const, label: "Funder deadline", date: g.deadline }], `${g.title} plan`), "text/calendar")}>
            Add the plan to my calendar (.ics)
          </button>
          <button
            className="sm"
            onClick={() => {
              if (window.confirm("Rebuild the plan from the template? Tasks you added or edited will be replaced.")) update(g.id, { tasks: buildPlan(g.funderType, g.deadline, today, g.owner) }, "Rebuilt the application plan");
            }}
          >
            Rebuild from template
          </button>
        </div>
      </div>
    </>
  );
}
