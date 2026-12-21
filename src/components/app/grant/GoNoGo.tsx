"use client";

import { useState } from "react";
import { useStore } from "../store";
import { NumberField, pct } from "../ui";
import { CRITERIA, MIN_LEAD, THRESHOLDS, economics, evaluateGate, gateItems, leadTimeAnswer, recommend, samAnswer, weightedScore, winChance } from "@/lib/grants/scoring";
import { workingDaysBetween } from "@/lib/grants/dates";
import { money } from "@/lib/grants/model";
import { buildPlan } from "@/lib/grants/plan";
import type { GateAnswer, Grant } from "@/lib/grants/types";

const VERDICT = { go: "Go", discuss: "Discuss", nogo: "No-go", blocked: "Not ready" };

export function GoNoGo({ g, openPlan }: { g: Grant; openPlan: () => void }) {
  const { grants, settings, update, today, me } = useStore();
  const [reason, setReason] = useState("");
  const gate = evaluateGate(g, today, settings.samExpires);
  const score = weightedScore(g.ratings);
  const rec = recommend(g, grants, today, settings.hourlyRate, settings.samExpires);
  const win = winChance(grants.filter((x) => x.id !== g.id), g.funderType);
  const eco = economics(g.amount, g.estHours, settings.hourlyRate, win.p);
  const lead = g.deadline ? workingDaysBetween(today, g.deadline) : null;

  const answer = (id: string, a: GateAnswer) => update(g.id, { gate: { ...g.gate, [id]: g.gate[id] === a ? "" : a } });
  const rate = (id: string, n: number) => update(g.id, { ratings: { ...g.ratings, [id]: n }, stage: g.stage === "prospect" ? "qualifying" : g.stage });

  const decide = (verdict: "go" | "discuss" | "nogo") => {
    const decision = { verdict, by: me.name || me.email, at: new Date().toISOString(), reason: reason.trim(), score: score ?? 0 };
    const patch: Partial<Grant> = { decision };
    if (verdict === "go") {
      patch.stage = "writing";
      if (!g.tasks.length && g.deadline) patch.tasks = buildPlan(g.funderType, g.deadline, today, g.owner);
    }
    if (verdict === "nogo") patch.stage = "passed";
    update(g.id, patch, `Decision: ${VERDICT[verdict]}${score !== null ? ` (score ${score.toFixed(2)})` : ""}${reason.trim() ? `. ${reason.trim()}` : ""}`);
    setReason("");
    if (verdict === "go") openPlan();
  };

  return (
    <div className="two" style={{ gap: 18, gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1fr)" }}>
      <div>
        <div className="panel">
          <div className="ph"><h3>1. Eligibility gate</h3><span className={`pill ${gate.status}`}>{gate.status === "pass" ? "Passed" : gate.status === "fail" ? "Failed" : `${gate.open.length} to answer`}</span></div>
          <p className="note" style={{ marginTop: -6 }}>Any No is a no-go, whatever the score. Not sure blocks a Go until it&apos;s answered.</p>
          {gateItems(g.funderType).map((it) => {
            const auto = it.id === "leadtime" ? leadTimeAnswer(g, today) : it.id === "sam" && !g.gate.sam ? samAnswer(g.deadline, settings.samExpires) : "";
            const a = auto || g.gate[it.id] || "";
            return (
              <div className="gaterow" key={it.id}>
                <div>
                  <b style={{ fontWeight: 600, fontSize: 15 }}>{it.label}</b>
                  <p className="help">
                    {it.id === "leadtime"
                      ? g.deadline
                        ? `${lead} working days until the deadline; this funder type needs ${MIN_LEAD[g.funderType]}.`
                        : "Add the deadline on the Details tab."
                      : it.id === "sam" && auto
                        ? `From Settings: SAM.gov expires ${settings.samExpires}${auto === "no" ? ", before this deadline. Renew first." : "."}`
                        : it.help}
                  </p>
                </div>
                {it.id === "leadtime" ? (
                  <span className={`pill ${a === "yes" ? "go" : a === "no" ? "nogo" : "none"}`}>{a === "yes" ? "Yes" : a === "no" ? "No" : "No deadline"}</span>
                ) : (
                  <div className="seg" role="group" aria-label={it.label}>
                    <button className="y" aria-pressed={a === "yes"} onClick={() => answer(it.id, "yes")}>Yes</button>
                    <button className="u" aria-pressed={a === "unsure"} onClick={() => answer(it.id, "unsure")}>Not sure</button>
                    <button className="n" aria-pressed={a === "no"} onClick={() => answer(it.id, "no")}>No</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="panel">
          <div className="ph"><h3>2. Weighted score</h3>{score !== null && <span className="mono">{score.toFixed(2)} / 5</span>}</div>
          <p className="note" style={{ marginTop: -6 }}>Rate 1 to 5. The lines under each criterion describe a 1, a 3 and a 5 so two people score alike.</p>
          {CRITERIA.map((c) => {
            const v = g.ratings[c.id];
            return (
              <div className="rate" key={c.id}>
                <div><b style={{ fontWeight: 600 }}>{c.label}</b><div className="note">{Math.round(c.weight * 100)}% of the score</div></div>
                <div>
                  <div className="dots" role="group" aria-label={c.label}>
                    {[1, 2, 3, 4, 5].map((n) => <button key={n} aria-pressed={v === n} onClick={() => rate(c.id, n)}>{n}</button>)}
                  </div>
                  <div className="anchor">1: {c.anchors[0]} · 3: {c.anchors[1]} · 5: {c.anchors[2]}</div>
                </div>
                <span className="num mono">{v ? (v * c.weight).toFixed(2) : "–"}</span>
              </div>
            );
          })}
        </div>

        <div className="panel">
          <h3>3. Cost of applying against what it&apos;s worth</h3>
          <div className="form three">
            <div><label htmlFor="gn-hours">Staff hours to apply (estimate)</label><NumberField id="gn-hours" value={g.estHours} onChange={(estHours) => update(g.id, { estHours })} placeholder="e.g. 60" /></div>
            <div><label>Cost of an hour</label><div className="mono" style={{ paddingTop: 9 }}>{money(settings.hourlyRate)} <span className="note">(Settings)</span></div></div>
            <div><label>Chance of winning</label><div className="mono" style={{ paddingTop: 9 }}>{pct(win.p * 100)}</div></div>
          </div>
          <p className="help">
            Win chance starts at {pct(win.prior * 100)} for this funder type and moves toward your own record ({win.wins} won of {win.decided} decided) as results come in.
          </p>
          <div className="kpis" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", marginTop: 12, marginBottom: 0 }}>
            <div className="fig"><div className="n">{money(eco.cost)}</div><div className="t">Staff cost to apply</div></div>
            <div className="fig"><div className="n">{money(eco.expected)}</div><div className="t">Expected value ({money(g.amount, true)} × {pct(win.p * 100)})</div></div>
            <div className={`fig ${eco.warn ? "warn" : eco.ratio ? "hot" : ""}`}><div className="n">{eco.ratio ? `${eco.ratio.toFixed(1)}×` : "–"}</div><div className="t">Return on effort (aim for 10× or more)</div></div>
          </div>
        </div>
      </div>

      <div>
        <div className={`verdict ${rec.verdict}`} style={{ position: "sticky", top: 80 }}>
          <div className="note">Recommendation</div>
          <div className="big">{VERDICT[rec.verdict]}</div>
          <div className="gauge" aria-hidden="true">{score !== null && <i style={{ left: `calc(${((score - 1) / 4) * 100}% - 2px)` }} />}</div>
          <div className="gscale"><span>1</span><span>No-go</span><span>{THRESHOLDS.discuss}</span><span>Discuss</span><span>{THRESHOLDS.go}</span><span>Go</span><span>5</span></div>
          <ul className="rules">{rec.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          <div style={{ marginTop: 14 }}>
            <label htmlFor="gn-reason">Reason for the decision (saved with it)</label>
            <textarea id="gn-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Strong fit; ED agreed to cover match from operating" style={{ minHeight: 64 }} />
          </div>
          <div className="tools" style={{ marginTop: 10 }}>
            <button className="pri sm" disabled={gate.status !== "pass"} title={gate.status !== "pass" ? "The gate must pass first" : undefined} onClick={() => decide("go")}>Decide: Go</button>
            <button className="sm" onClick={() => decide("discuss")}>Discuss</button>
            <button className="sm danger" onClick={() => decide("nogo")}>Don&apos;t apply</button>
          </div>
          {g.decision && (
            <p className="note" style={{ marginTop: 12 }}>
              Last decision: <b>{VERDICT[g.decision.verdict]}</b> by {g.decision.by}, {new Date(g.decision.at).toLocaleDateString()}{g.decision.reason ? `: “${g.decision.reason}”` : ""}
            </p>
          )}
          <p className="note">The team decides; the score informs. Thresholds come from the TRACE Framework (Resource R2) and can be tuned once you have 10 decided applications.</p>
        </div>
      </div>
    </div>
  );
}
