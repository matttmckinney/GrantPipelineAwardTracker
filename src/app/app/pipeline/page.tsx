"use client";

import Link from "@/components/Go";
import { useMemo, useState } from "react";
import { useStore } from "@/components/app/store";
import { NewGrant } from "@/components/app/NewGrant";
import { money } from "@/lib/grants/model";
import { band, weightedScore, needsReview } from "@/lib/grants/scoring";
import { daysBetween, fmtDate } from "@/lib/grants/dates";
import { FUNDER_TYPES, STAGES, type Grant, type Stage } from "@/lib/grants/types";

const BOARD: Stage[] = ["prospect", "qualifying", "writing", "submitted", "awarded"];
const VERDICT = { go: "Go", discuss: "Discuss", nogo: "No-go" };

function ScorePill({ g }: { g: Grant }) {
  const s = g.decision?.score ?? weightedScore(g.ratings);
  if (g.decision) return <span className={`pill ${g.decision.verdict}`}>{VERDICT[g.decision.verdict]} {g.decision.score ? g.decision.score.toFixed(1) : ""}</span>;
  if (s === null) return <span className="pill none">Not scored</span>;
  return <span className={`pill ${band(s)}`}>{s.toFixed(1)}</span>;
}

function Due({ g, today }: { g: Grant; today: string }) {
  if (!g.deadline || g.stage === "awarded" || g.stage === "submitted") return null;
  const d = daysBetween(today, g.deadline);
  return <span style={{ color: d < 0 ? "var(--mute)" : d <= 14 ? "var(--bad)" : undefined }}>{d < 0 ? "Deadline passed" : d === 0 ? "Due today" : `Due ${fmtDate(g.deadline, false)} · ${d}d`}</span>;
}

export default function Pipeline() {
  const { grants, update, today } = useStore();
  const [view, setView] = useState<"board" | "list">("board");
  const [adding, setAdding] = useState(false);
  const [over, setOver] = useState<Stage | null>(null);
  const [type, setType] = useState("");
  const [owner, setOwner] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const owners = useMemo(() => [...new Set(grants.map((g) => g.owner).filter(Boolean))].sort(), [grants]);
  const shown = grants.filter((g) => (!type || g.funderType === type) && (!owner || g.owner === owner));

  const move = (id: string, stage: Stage) => {
    const g = grants.find((x) => x.id === id);
    if (!g || g.stage === stage) return;
    const label = STAGES.find((s) => s.id === stage)!.label;
    update(id, { stage }, `Moved to ${label}`);
  };

  return (
    <>
      <div className="apphead">
        <div>
          <div className="crumbs">Pipeline</div>
          <h1>Opportunities</h1>
        </div>
        <div className="tools">
          <select aria-label="Funder type" value={type} onChange={(e) => setType(e.target.value)} style={{ width: "auto" }}>
            <option value="">All funder types</option>
            {FUNDER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {owners.length > 1 && (
            <select aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)} style={{ width: "auto" }}>
              <option value="">Everyone</option>
              {owners.map((o) => <option key={o}>{o}</option>)}
            </select>
          )}
          <div className="tabs" role="tablist" style={{ margin: 0 }}>
            <button role="tab" aria-selected={view === "board"} className="sm" onClick={() => setView("board")}>Board</button>
            <button role="tab" aria-selected={view === "list"} className="sm" onClick={() => setView("list")}>List</button>
          </div>
          <button className="pri sm" onClick={() => setAdding(true)}>New opportunity</button>
        </div>
      </div>
      {adding && <NewGrant onClose={() => setAdding(false)} />}

      {view === "board" ? (
        <>
          <div className="board">
            {BOARD.map((stage) => {
              const meta = STAGES.find((s) => s.id === stage)!;
              const items = shown.filter((g) => g.stage === stage).sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
              return (
                <div
                  key={stage}
                  className={`col${over === stage ? " over" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
                  onDragLeave={() => setOver(null)}
                  onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain"), stage); }}
                >
                  <h4 title={meta.hint}>{meta.label} <span>{items.length} · {money(items.reduce((a, g) => a + g.amount, 0), true)}</span></h4>
                  {items.map((g) => (
                    <Link key={g.id} href={`/app/grant?id=${g.id}`} className="gc" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", g.id)}>
                      <b>{g.title || "Untitled"}</b>
                      <span className="note">{g.funder}</span>
                      <div className="meta"><span>{money(g.amount, true)}</span><ScorePill g={g} /></div>
                      <div className="meta"><Due g={g} today={today} />{needsReview(g, today) && <span className="pill discuss">Review</span>}</div>
                    </Link>
                  ))}
                  {items.length === 0 && <p className="note" style={{ margin: 4 }}>Drag a card here.</p>}
                </div>
              );
            })}
          </div>
          <p className="note">Drag cards between columns to change their stage. Declined and not-pursued opportunities are in the list view.</p>
        </>
      ) : (
        <div className="panel scroll">
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> Show declined and not pursued
          </label>
          <table>
            <thead><tr><th>Opportunity</th><th>Funder</th><th>Stage</th><th>Score</th><th className="num">Amount</th><th>Deadline</th><th>Owner</th></tr></thead>
            <tbody>
              {shown
                .filter((g) => showClosed || (g.stage !== "declined" && g.stage !== "passed"))
                .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))
                .map((g) => (
                  <tr key={g.id}>
                    <td><Link href={`/app/grant?id=${g.id}`}><b style={{ fontWeight: 600 }}>{g.title || "Untitled"}</b></Link></td>
                    <td>{g.funder}<div className="note">{FUNDER_TYPES.find((t) => t.id === g.funderType)?.label}</div></td>
                    <td>
                      <select aria-label="Stage" value={g.stage} onChange={(e) => move(g.id, e.target.value as Stage)} style={{ width: "auto", minHeight: 34, padding: "4px 8px" }}>
                        {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </td>
                    <td><ScorePill g={g} /></td>
                    <td className="num">{money(g.amount)}</td>
                    <td>{fmtDate(g.deadline)}</td>
                    <td>{g.owner}</td>
                  </tr>
                ))}
              {shown.length === 0 && <tr><td colSpan={7} className="note">No opportunities yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
