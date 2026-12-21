"use client";

import Link, { useNav } from "@/components/Go";
import { usePathname } from "next/navigation";
import { routeOf } from "@/lib/nav";
import { useMemo } from "react";
import { Workspace, useStore } from "@/components/app/store";
import { signOut } from "@/lib/auth";
import { allObligations, obligationStatus } from "@/lib/grants/compliance";

function Shell({ children }: { children: React.ReactNode }) {
  const { me, grants, settings, today, saving, error } = useStore();
  const path = routeOf(usePathname());
  const router = useNav();
  const late = useMemo(() => allObligations(grants, settings).filter((o) => obligationStatus(o, grants, today) === "overdue").length, [grants, settings, today]);
  const awards = grants.filter((g) => g.stage === "awarded").length;
  const nav = [
    { href: "/app", label: "Dashboard" },
    { href: "/app/pipeline", label: "Pipeline" },
    { href: "/app/awards", label: "Awards", count: awards || undefined, quiet: true },
    { href: "/app/calendar", label: "Calendar", count: late || undefined },
    { href: "/app/settings", label: "Settings" },
  ];
  const current = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href) || (href === "/app/pipeline" && path.startsWith("/app/grant"))) ? "page" : undefined;
  return (
    <div className="shell">
      <aside className="side">
        <div className="org">{me.org}</div>
        {nav.map((n) => (
          <Link key={n.href} href={n.href} aria-current={current(n.href)}>
            {n.label}
            {n.count ? <span className="ct" style={n.quiet ? { background: "var(--card-2)", color: "var(--mute)" } : undefined} title={n.quiet ? undefined : "Overdue items"}>{n.count}</span> : null}
          </Link>
        ))}
        {me.admin && <Link href="/admin">Access requests</Link>}
        <div className="foot">
          <div className="note">{me.name || me.email}</div>
          <button className="linkish note" onClick={async () => { await signOut(); router.push("/"); }}>Sign out</button>
          <p className="note" role="status" style={{ marginTop: 10, color: error ? "var(--bad)" : undefined }}>{error || (saving ? "Saving…" : "All changes saved")}</p>
        </div>
      </aside>
      <div className="main">{children}</div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Workspace
      gate={(p) => (
        <section className="band tight">
          <div className="in gate card">
            {p.k === "loading" && <p className="lead">Opening your workspace…</p>}
            {p.k === "out" && (
              <>
                <h1>Members only</h1>
                <p className="lead">Sign in to open your grant pipeline, or request access if you&apos;re new.</p>
                <div className="acts"><Link className="btn pri" href="/sign-in">Sign in</Link><Link className="btn" href="/request-access">Request access</Link></div>
              </>
            )}
            {p.k === "pending" && (
              <>
                <h1>Almost there</h1>
                <p className="lead">{p.me.status === "pending" ? "Your request is waiting for approval. We'll let you know as soon as it's approved." : "This account isn't active. Contact Head Start Solutions to restore access."}</p>
              </>
            )}
            {p.k === "error" && <p className="lead">{p.msg}</p>}
          </div>
        </section>
      )}
    >
      <Shell>{children}</Shell>
    </Workspace>
  );
}
