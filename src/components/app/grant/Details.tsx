"use client";

import { useStore } from "../store";
import { Field, NumberField, TextField } from "../ui";
import { FUNDER_TYPES, type FunderType, type Grant } from "@/lib/grants/types";
import { shiftPlan } from "@/lib/grants/plan";
import { useState } from "react";

export function Details({ g }: { g: Grant }) {
  const { update, team, today, me } = useStore();
  const set = (p: Partial<Grant>, note?: string) => update(g.id, p, note);
  const [entry, setEntry] = useState("");
  return (
    <div className="two" style={{ gap: 18 }}>
      <div className="panel form">
        <Field label="Opportunity name" htmlFor="d-title" wide><TextField id="d-title" value={g.title} onChange={(title) => set({ title })} /></Field>
        <Field label="Funder" htmlFor="d-funder"><TextField id="d-funder" value={g.funder} onChange={(funder) => set({ funder })} /></Field>
        <Field label="Funder type" htmlFor="d-type" help="Sets the gate, the lead time and the plan template.">
          <select id="d-type" value={g.funderType} onChange={(e) => set({ funderType: e.target.value as FunderType })}>
            {FUNDER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Amount to request" htmlFor="d-amt"><NumberField id="d-amt" prefix="$" value={g.amount} onChange={(amount) => set({ amount })} /></Field>
        <Field label="Match or cost share (% of request)" htmlFor="d-match"><NumberField id="d-match" value={g.matchPct} onChange={(matchPct) => set({ matchPct })} /></Field>
        <Field label="Application deadline" htmlFor="d-dl" help={g.tasks.length ? "Changing it moves the open plan tasks with it." : undefined}>
          <input
            id="d-dl"
            type="date"
            value={g.deadline}
            onChange={(e) => {
              const deadline = e.target.value;
              set({ deadline, tasks: g.tasks.length && deadline ? shiftPlan(g.tasks, g.funderType, g.deadline, deadline, today) : g.tasks }, `Deadline set to ${deadline || "none"}`);
            }}
          />
        </Field>
        <Field label="Letter of intent deadline (if any)" htmlFor="d-loi"><input id="d-loi" type="date" value={g.loiDeadline} onChange={(e) => set({ loiDeadline: e.target.value })} /></Field>
        <Field label="Program it would fund" htmlFor="d-prog"><TextField id="d-prog" value={g.program} onChange={(program) => set({ program })} /></Field>
        <Field label="Lead" htmlFor="d-owner">
          <input id="d-owner" list="team-names" value={g.owner} onChange={(e) => set({ owner: e.target.value })} />
          <datalist id="team-names">{team.map((t) => <option key={t.email} value={t.name || t.email} />)}</datalist>
        </Field>
        <Field label="Link to the notice or guidelines" htmlFor="d-url" wide help={g.url ? <a href={g.url} target="_blank" rel="noreferrer">Open the link</a> : "Paste the page from Grants.gov, the funder's site or your search tool."}>
          <TextField id="d-url" type="url" value={g.url} onChange={(url) => set({ url })} placeholder="https://" />
        </Field>
        <Field label="Notes" htmlFor="d-notes" wide><TextField id="d-notes" area value={g.notes} onChange={(notes) => set({ notes })} placeholder="Fit, contacts, what the program officer said…" /></Field>
      </div>
      <div className="panel">
        <h3>Activity and funder log</h3>
        <p className="note">Calls with the program officer, feedback on a decline, anything worth remembering at renewal.</p>
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            if (!entry.trim()) return;
            set({}, entry.trim());
            setEntry("");
          }}
          style={{ flexWrap: "nowrap", marginBottom: 12 }}
        >
          <input aria-label="Add a note" value={entry} onChange={(e) => setEntry(e.target.value)} placeholder={`Add a note as ${me.name || me.email}`} />
          <button className="sm" type="submit">Add</button>
        </form>
        <div style={{ maxHeight: 520, overflowY: "auto" }}>
          {[...g.log].reverse().map((l) => (
            <p key={l.id} style={{ margin: "0 0 10px", fontSize: 14 }}>
              {l.text}
              <br />
              <span className="note">{l.by} · {new Date(l.at).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
