"use client";

import Link from "@/components/Go";
import { usePathname } from "next/navigation";
import { DEMO, routeOf } from "@/lib/nav";

export const PRODUCT = "Grant Pipeline";

export function Header() {
  const path = routeOf(usePathname());
  const inApp = path.startsWith("/app") || path.startsWith("/admin");
  return (
    <header className="top">
      <Link href="/" className="brand" aria-label={`${PRODUCT} by Head Start Solutions, home`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hss-logo.png" alt="Head Start Solutions" width={120} height={40} />
        <span className="tag">{PRODUCT}</span>
      </Link>
      <span className="sp" />
      {DEMO && <span className="pill discuss" title="Sample data, kept in this browser only">Demo</span>}
      {inApp ? (
        <Link className="top-link" href="/">About Grant Pipeline</Link>
      ) : (
        <>
          <Link className="top-link hide-sm" href="/#how">How it works</Link>
          <Link className="top-link" href="/sign-in">Sign in</Link>
          <Link className="btn pri sm" href="/request-access">Request access</Link>
        </>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site">
      <div className="in">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hss-logo.png" alt="Head Start Solutions" width={90} height={30} />
          <p className="note">Grant Pipeline and Award Tracker. A Head Start Solutions member tool. © {new Date().getFullYear()} Head Start Solutions</p>
        </div>
        <div>
          <Link href="/request-access">Request access</Link>
          <Link href="/sign-in">Sign in</Link>
        </div>
      </div>
    </footer>
  );
}

export function PageHead({ chip, title, lead }: { chip: string; title: string; lead: string }) {
  return (
    <section className="band" style={{ paddingBottom: 0, overflow: "hidden" }}>
      <div className="glow" style={{ right: -200, top: -260 }} />
      <div className="in" style={{ maxWidth: 1200 }}>
        <span className="chip"><i />{chip}</span>
        <h1 style={{ fontSize: "clamp(34px, 4.6vw, 56px)" }}>{title}</h1>
        <p className="lead">{lead}</p>
      </div>
    </section>
  );
}
