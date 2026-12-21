"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "./store";
import { defaultAward, newGrant } from "@/lib/grants/model";
import { FUNDER_TYPES, type FunderType } from "@/lib/grants/types";

/** Adds an opportunity, or an award the organization already holds. */
export function NewGrant({ award = false, onClose }: { award?: boolean; onClose: () => void }) {
  const { add, today, me } = useStore();
  const router = useRouter();
  const [err, setErr] = useState("");
  return (
    <form
      className="panel form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const v = (k: string) => String(f.get(k) ?? "").trim();
        if (!v("title") || !v("funder")) return setErr("Add a name and the funder.");
        const amount = Number(v("amount").replace(/[$,\s]/g, "")) || 0;
        const g = newGrant({ title: v("title"), funder: v("funder"), funderType: v("type") as FunderType, amount, deadline: v("deadline"), owner: me.name, stage: award ? "awarded" : "prospect" });
        if (award) g.award = defaultAward(g, today);
        await add(g);
        router.push(`/app/grants/${g.id}${award ? "?tab=award" : ""}`);
      }}
    >
      <div className="w ph" style={{ marginBottom: 0 }}>
        <h3>{award ? "Add an award you already have" : "New opportunity"}</h3>
        <button type="button" className="sm" onClick={onClose}>Cancel</button>
      </div>
      <div><label htmlFor="ng-title">{award ? "Award name" : "Opportunity name"}</label><input id="ng-title" name="title" placeholder={award ? "e.g. Workforce Pathways, Year 2" : "e.g. Youth Mentoring Initiative 2027"} autoFocus /></div>
      <div><label htmlFor="ng-funder">Funder</label><input id="ng-funder" name="funder" placeholder="e.g. U.S. Department of Labor" /></div>
      <div>
        <label htmlFor="ng-type">Funder type</label>
        <select id="ng-type" name="type" defaultValue="foundation">
          {FUNDER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      <div><label htmlFor="ng-amt">{award ? "Award amount" : "Amount to request"}</label><input id="ng-amt" name="amount" inputMode="decimal" placeholder="$" /></div>
      {!award && <div><label htmlFor="ng-dl">Application deadline</label><input id="ng-dl" name="deadline" type="date" /></div>}
      <div className="w"><button className="pri" type="submit">{award ? "Add award and enter its terms" : "Add opportunity"}</button> <span className="msg warn">{err}</span></div>
    </form>
  );
}
