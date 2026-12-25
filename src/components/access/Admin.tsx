"use client";

import Link, { useNav } from "@/components/Go";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type Account,
  type AccessStatus,
  decide,
  getAccount,
  listAccounts,
  makeResetLink,
  type Plan,
  removeAccount,
  signOut,
} from "@/lib/auth";
import type { OrgMatch } from "@/lib/orgs";

const LABEL: Record<AccessStatus, string> = { pending: "Waiting", approved: "Active", paused: "Paused", declined: "Declined" };
type Filter = "all" | AccessStatus;

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Never";

/** Head Start Solutions only: every account, with approve, deny, pause, remove and password links. */
export function Admin() {
  const router = useNav();
  const [me, setMe] = useState<Account | null | undefined>(undefined);
  const [all, setAll] = useState<Account[]>([]);
  const [plans, setPlans] = useState<Record<string, Plan>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [choose, setChoose] = useState<{ account: Account; orgs: OrgMatch[] } | null>(null);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);

  const refresh = useCallback(() => listAccounts().then(setAll), []);
  useEffect(() => {
    getAccount().then((a) => {
      setMe(a);
      if (a?.admin) refresh();
    });
  }, [refresh]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: all.length, pending: 0, approved: 0, paused: 0, declined: 0 };
    all.forEach((a) => c[a.status]++);
    return c;
  }, [all]);

  if (me === undefined) return null;
  if (!me?.admin || me.status !== "approved") {
    return (
      <section className="band tight">
        <div className="in gate card">
          <h1>Admins only</h1>
          <p className="lead">This dashboard is for Head Start Solutions staff. Sign in with an admin account to see it.</p>
          <div className="acts"><Link className="btn pri" href="/sign-in">Sign in</Link></div>
        </div>
      </section>
    );
  }

  const act = async (a: Account, s: AccessStatus, choice?: { join: string } | { create: true }) => {
    const { problem, orgs } = await decide(a.email, s, s === "approved" ? plans[a.email] ?? a.plan ?? "Member" : undefined, choice);
    if (orgs) {
      setNote("");
      setChoose({ account: a, orgs });
      window.scrollTo({ top: 0 });
      return;
    }
    setChoose(null);
    setNote(problem ? `That didn't save: ${problem}` : `${a.org || a.email}: ${LABEL[s].toLowerCase()}.${s === "approved" ? ` Let ${a.name.split(" ")[0] || "them"} know they can sign in now.` : ""}`);
    refresh();
  };
  const remove = async (a: Account) => {
    if (!window.confirm(`Remove ${a.email}? This deletes the account and signs them out. It can't be undone.`)) return;
    const problem = await removeAccount(a.email);
    setNote(problem ? `That didn't work: ${problem}` : `${a.email} removed.`);
    refresh();
  };

  const waiting = all.filter((a) => a.status === "pending");
  const needle = q.trim().toLowerCase();
  const shown = all.filter(
    (a) => (filter === "all" || a.status === filter) && (!needle || `${a.name} ${a.org} ${a.email}`.toLowerCase().includes(needle)),
  );

  return (
    <section className="band tight">
      <div className="in">
        <div className="apphead">
          <div className="mhead">
            <span className="chip"><i />Admin dashboard</span>
            <h1>Accounts and access</h1>
            <p className="note">Everyone who has requested access or holds an account. Approving lets the person sign in with the password they chose, from any computer.</p>
          </div>
          <div className="tools">
            <Link className="btn sm" href="/app">Open the app</Link>
            <button className="sm" onClick={async () => { await signOut(); router.push("/"); }}>Sign out</button>
          </div>
        </div>

        {note && <p className="msg" role="status">{note}</p>}
        {choose && (
          <div className="panel" role="group" aria-label="Choose the organization" style={{ marginBottom: 18 }}>
            <h3>Where does {choose.account.name || choose.account.email} belong?</h3>
            <p className="note">
              {choose.account.email} asked for access as &quot;{choose.account.org}&quot;. A matching organization already has a workspace. Adding them
              there lets them see and change everything in it, so check that they really work there.
            </p>
            <div className="reqs">
              {choose.orgs.map((o) => (
                <div key={o.key} className="req">
                  <div>
                    <b>{o.name}</b>
                    <div className="note">{o.people.length ? o.people.join(", ") : "Saved work, but no accounts now"}</div>
                  </div>
                  <div className="tools"><button className="sm" onClick={() => act(choose.account, "approved", { join: o.key })}>Add to this organization</button></div>
                </div>
              ))}
            </div>
            <div className="tools" style={{ marginTop: 12 }}>
              <button className="sm pri" onClick={() => act(choose.account, "approved", { create: true })}>Keep separate, start a new workspace</button>
              <button className="sm" onClick={() => setChoose(null)}>Cancel</button>
            </div>
          </div>
        )}

        <div className="kpis" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", marginBottom: 18 }}>
          <div className={`fig${counts.pending ? " hot" : ""}`}><div className="n">{counts.pending}</div><div className="t">Waiting for approval</div></div>
          <div className="fig"><div className="n">{counts.approved}</div><div className="t">Active accounts</div></div>
          <div className="fig"><div className="n">{counts.paused}</div><div className="t">Paused</div></div>
          <div className="fig"><div className="n">{counts.declined}</div><div className="t">Declined</div></div>
        </div>

        <div className="panel">
          <h3>Waiting for approval ({waiting.length})</h3>
          {waiting.length === 0 && <p className="note">No requests waiting.</p>}
          <div className="reqs">
            {waiting.map((a) => (
              <div key={a.email} className="req">
                <div>
                  <b>{a.name || a.email}</b>{a.title ? `, ${a.title}` : ""}
                  <div>{a.org}</div>
                  <div className="note">{a.email} · requested {when(a.requestedAt)}</div>
                  {a.programs && <div className="note">Grants a year: {a.programs}</div>}
                  {a.note && <div className="note">“{a.note}”</div>}
                </div>
                <div className="tools">
                  <select aria-label={`Plan for ${a.org}`} value={plans[a.email] ?? "Member"} onChange={(e) => setPlans({ ...plans, [a.email]: e.target.value as Plan })}>
                    <option>Member</option>
                    <option>Partner</option>
                  </select>
                  <button className="sm pri" onClick={() => act(a, "approved")}>Approve</button>
                  <button className="sm" onClick={() => act(a, "declined")}>Deny</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel" style={{ marginTop: 18 }}>
          <div className="ph">
            <h3>All accounts ({counts.all})</h3>
            <div className="tools">
              <input aria-label="Search accounts" placeholder="Search name, organization or email" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 260 }} />
              <select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} style={{ width: "auto" }}>
                <option value="all">All ({counts.all})</option>
                <option value="pending">Waiting ({counts.pending})</option>
                <option value="approved">Active ({counts.approved})</option>
                <option value="paused">Paused ({counts.paused})</option>
                <option value="declined">Declined ({counts.declined})</option>
              </select>
              <button className="sm" onClick={refresh}>Refresh</button>
            </div>
          </div>
          <div className="scroll">
            <table className="stack">
              <thead>
                <tr><th>Person</th><th>Organization</th><th>Plan</th><th>Status</th><th>Requested</th><th>Last sign-in</th><th /></tr>
              </thead>
              <tbody>
                {shown.map((a) => {
                  const self = a.email === me.email;
                  return (
                    <tr key={a.email}>
                      <td data-l="Person"><b>{a.name || "—"}</b>{a.admin ? " (admin)" : ""}<br /><span className="note">{a.email}</span></td>
                      <td data-l="Organization">{a.org || "—"}{a.title ? <><br /><span className="note">{a.title}</span></> : null}</td>
                      <td data-l="Plan">{a.plan ?? "—"}</td>
                      <td data-l="Status"><span className={`pill ${a.status}`}>{LABEL[a.status]}</span></td>
                      <td data-l="Requested" className="note">{when(a.requestedAt)}</td>
                      <td data-l="Last sign-in" className="note">{when(a.lastSignInAt)}</td>
                      <td>
                        {!self && (
                          <div className="tools">
                            {a.status === "approved" ? (
                              <button className="sm" onClick={() => act(a, "paused")}>Pause</button>
                            ) : (
                              <button className="sm" onClick={() => act(a, "approved")}>{a.status === "pending" ? "Approve" : "Turn on"}</button>
                            )}
                            <button className="sm" onClick={async () => setLink({ email: a.email, url: await makeResetLink(a.email) })}>Password link</button>
                            <button className="sm" onClick={() => remove(a)}>Remove</button>
                          </div>
                        )}
                        {link?.email === a.email && (
                          <p className="note" style={{ marginTop: 6 }}>
                            {link.url ? (
                              <>One-time link to set a new password (valid 3 days). Copy it into an email to {a.email}:{" "}
                                <input readOnly value={link.url} onFocus={(e) => e.target.select()} /></>
                            ) : "That link couldn't be made."}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {shown.length === 0 && <tr><td colSpan={7} className="note">No accounts match.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
