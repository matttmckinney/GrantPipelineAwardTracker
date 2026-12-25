"use client";

import { useState } from "react";
import { useStore } from "@/components/app/store";
import { Field, NumberField } from "@/components/app/ui";
import { PRIOR_WIN } from "@/lib/grants/scoring";
import { FUNDER_TYPES } from "@/lib/grants/types";
import { money } from "@/lib/grants/model";
import { SINGLE_AUDIT_THRESHOLD } from "@/lib/grants/compliance";
import { DEMO } from "@/lib/nav";
import { demoReset } from "@/components/app/store";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Settings() {
  const { settings, saveSettings, team, me } = useStore();
  const [s, setS] = useState(settings);
  const [msg, setMsg] = useState("");
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  return (
    <>
      <div className="apphead"><div><div className="crumbs">Settings</div><h1>{me.org}</h1></div></div>
      <div className="two" style={{ gap: 18 }}>
        <form
          className="panel form"
          onSubmit={async (e) => {
            e.preventDefault();
            await saveSettings(s);
            setMsg("Saved.");
          }}
        >
          <Field label="Cost of one staff hour spent applying" htmlFor="st-rate" wide help="Salary plus benefits per hour, roughly. Used for the cost of applying on the go or no-go screen.">
            <NumberField id="st-rate" prefix="$" value={s.hourlyRate} onChange={(hourlyRate) => setS({ ...s, hourlyRate })} />
          </Field>
          <Field label="SAM.gov registration expires" htmlFor="st-sam" help="Find it on SAM.gov under your entity. Federal deadlines are checked against it, and the calendar reminds you 60 days ahead.">
            <input id="st-sam" type="date" value={s.samExpires} onChange={(e) => setS({ ...s, samExpires: e.target.value })} />
          </Field>
          <Field label="Unique Entity ID (UEI)" htmlFor="st-uei"><input id="st-uei" value={s.uei} maxLength={12} onChange={(e) => setS({ ...s, uei: e.target.value.toUpperCase() })} placeholder="12 characters" /></Field>
          <Field label="Fiscal year starts in" htmlFor="st-fy">
            <select id="st-fy" value={s.fiscalYearStart} onChange={(e) => setS({ ...s, fiscalYearStart: Number(e.target.value) })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </Field>
          <Field label="Federal funds spent this fiscal year" htmlFor="st-fed" help={`At ${money(SINGLE_AUDIT_THRESHOLD)} or more, a Single Audit is required (2 CFR 200.501).`}>
            <NumberField id="st-fed" prefix="$" value={s.federalSpendThisYear} onChange={(federalSpendThisYear) => setS({ ...s, federalSpendThisYear })} />
          </Field>
          <div className="w">
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)", fontSize: 15 }}>
              <input type="checkbox" checked={s.reminderEmails} onChange={(e) => setS({ ...s, reminderEmails: e.target.checked })} /> Email the team about upcoming dates (7 days before, and a Monday digest)
            </label>
          </div>
          <div className="w"><button className="pri" type="submit" disabled={!dirty}>Save settings</button> <span className="msg">{dirty ? "" : msg}</span></div>
        </form>
        <div>
          {DEMO && (
            <div className="panel">
              <h3>Demo data</h3>
              <p className="note">This demo keeps everything in your browser. Start over with the sample workspace at any time.</p>
              <button className="sm" onClick={() => { demoReset(); window.location.reload(); }}>Reset the sample data</button>
            </div>
          )}
          <div className="panel">
            <h3>Your team</h3>
            <p className="note">Everyone approved into {me.org} shares this pipeline. Colleagues join by requesting access; Head Start Solutions checks that they belong to your organization before adding them.</p>
            <table><tbody>{team.map((t) => <tr key={t.email}><td><b style={{ fontWeight: 600 }}>{t.name || t.email}</b><div className="note">{t.title}</div></td><td className="note">{t.email}</td></tr>)}</tbody></table>
          </div>
          <div className="panel">
            <h3>Starting win chances</h3>
            <p className="note">Used until you have a record. Each funder type&apos;s figure counts as five past applications, so your own wins and losses take over as they come in.</p>
            <table><tbody>{FUNDER_TYPES.map((f) => <tr key={f.id}><td>{f.label}</td><td className="num">{Math.round(PRIOR_WIN[f.id] * 100)}%</td></tr>)}</tbody></table>
          </div>
        </div>
      </div>
    </>
  );
}
