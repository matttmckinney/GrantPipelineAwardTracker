"use client";

import Link from "@/components/Go";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useNav } from "@/components/Go";
import { useStore } from "@/components/app/store";
import { Details } from "@/components/app/grant/Details";
import { GoNoGo } from "@/components/app/grant/GoNoGo";
import { Plan } from "@/components/app/grant/Plan";
import { Award } from "@/components/app/grant/Award";
import { Spending } from "@/components/app/grant/Spending";
import { defaultAward, money } from "@/lib/grants/model";
import { fmtDate } from "@/lib/grants/dates";
import { FUNDER_TYPES, STAGES, type Stage } from "@/lib/grants/types";

const TABS = [
  { id: "details", label: "Details" },
  { id: "decide", label: "Go or no-go" },
  { id: "plan", label: "Application plan" },
  { id: "award", label: "Award and compliance" },
  { id: "spending", label: "Spending" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function GrantPage() {
  const q = useSearchParams();
  const id = q.get("id") ?? "";
  const router = useNav();
  const { get, update, remove, today } = useStore();
  const g = get(id);
  const [tab, setTab] = useState<Tab>(() => (TABS.find((t) => t.id === q.get("tab"))?.id ?? (g?.stage === "awarded" ? "award" : "details")) as Tab);
  // Switch tabs without a page load; keep the tab in the address so a refresh stays on it.
  const go = (t: Tab) => {
    setTab(t);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", u);
  };

  if (!g) return <div className="panel empty"><h3>Not found</h3><p style={{ margin: "0 auto" }}>This opportunity may have been deleted. <Link href="/app/pipeline">Back to the pipeline</Link></p></div>;

  const setStage = (stage: Stage) => {
    const patch: Partial<typeof g> = { stage };
    if (stage === "awarded" && !g.award) patch.award = defaultAward(g, today);
    update(g.id, patch, `Moved to ${STAGES.find((s) => s.id === stage)!.label}`);
    if (stage === "awarded") go("award");
  };

  return (
    <>
      <div className="apphead">
        <div>
          <div className="crumbs"><Link href="/app/pipeline">Pipeline</Link> / {FUNDER_TYPES.find((t) => t.id === g.funderType)?.label}</div>
          <h1>{g.title || "Untitled opportunity"}</h1>
          <p className="note" style={{ margin: "4px 0 0" }}>
            {g.funder}{g.amount ? ` · ${money(g.amount)}` : ""}{g.deadline ? ` · deadline ${fmtDate(g.deadline)}` : ""}{g.owner ? ` · lead: ${g.owner}` : ""}
          </p>
        </div>
        <div className="tools">
          <label htmlFor="g-stage" style={{ margin: 0 }}>Stage</label>
          <select id="g-stage" value={g.stage} onChange={(e) => setStage(e.target.value as Stage)} style={{ width: "auto" }}>
            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <button
            className="sm danger"
            onClick={async () => {
              if (!window.confirm(`Delete "${g.title}"? Its plan, award terms and log go with it. This can't be undone.`)) return;
              await remove(g.id);
              router.push("/app/pipeline");
            }}
          >
            Delete
          </button>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.filter((t) => t.id !== "spending" || g.award).map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="sm" onClick={() => go(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === "details" && <Details g={g} />}
      {tab === "decide" && <GoNoGo g={g} openPlan={() => go("plan")} />}
      {tab === "plan" && <Plan g={g} />}
      {tab === "award" && <Award g={g} />}
      {tab === "spending" && <Spending g={g} />}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <GrantPage />
    </Suspense>
  );
}
