"use client";

import Link, { useNav } from "@/components/Go";
import { useEffect, useState } from "react";
import { DEMO } from "@/lib/nav";
import { adminSetup, requestAccount, sendAdminCode, setPasswordWithLink, signIn, signOut } from "@/lib/auth";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 10;

export function RequestAccessForm() {
  const [adminEmail, setAdminEmail] = useState(false);
  const [done, setDone] = useState<{ name: string; email: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (adminEmail) {
    return (
      <div className="card">
        <h3>That&apos;s the administrator email</h3>
        <p>The admin account doesn&apos;t need to request access. <Link href="/sign-in">Sign in</Link> with this email instead. The first time, you&apos;ll set your admin password there.</p>
      </div>
    );
  }
  if (done) {
    return (
      <div className="card">
        <span className="chip"><i />Request received</span>
        <h3 style={{ marginTop: 14 }}>Thanks, {done.name.split(" ")[0]}.</h3>
        <p>
          We review every request, usually within two business days. Once your account is approved, we&apos;ll let you
          know at {done.email}, and you can <Link href="/sign-in">sign in</Link> with the password you just chose.
        </p>
      </div>
    );
  }
  return (
    <form
      className="contact card"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const v = (k: string) => String(f.get(k) ?? "").trim();
        const pw = String(f.get("password") ?? "");
        if (!v("name") || !v("org") || !EMAIL.test(v("email"))) return setErr("Please add your name, organization and a work email.");
        if (pw.length < MIN_PASSWORD) return setErr(`Choose a password of at least ${MIN_PASSWORD} characters.`);
        if (pw !== String(f.get("password2") ?? "")) return setErr("The two passwords don't match.");
        const req = { name: v("name"), org: v("org"), email: v("email"), title: v("title"), programs: v("programs"), note: v("note"), website: v("website") };
        setBusy(true);
        setErr("");
        const problem = await requestAccount(req, pw);
        setBusy(false);
        if (problem === "admin_email") return setAdminEmail(true);
        if (problem) return setErr(problem);
        setDone({ name: req.name, email: req.email });
      }}
    >
      <div><label htmlFor="ra-name">Your name</label><input id="ra-name" name="name" autoComplete="name" /></div>
      <div><label htmlFor="ra-title">Role or title</label><input id="ra-title" name="title" autoComplete="organization-title" /></div>
      <div><label htmlFor="ra-org">Organization</label><input id="ra-org" name="org" autoComplete="organization" /></div>
      <div><label htmlFor="ra-email">Work email</label><input id="ra-email" name="email" type="email" autoComplete="email" /></div>
      <div><label htmlFor="ra-pw">Choose a password</label><input id="ra-pw" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} /></div>
      <div><label htmlFor="ra-pw2">Repeat the password</label><input id="ra-pw2" name="password2" type="password" autoComplete="new-password" /></div>
      <div className="w"><label htmlFor="ra-prog">About how many grants do you apply for each year?</label><input id="ra-prog" name="programs" placeholder="e.g. 10 to 15, mostly foundations" /></div>
      <div className="w"><label htmlFor="ra-note">What would help most? (optional)</label><input id="ra-note" name="note" /></div>
      <div className="w">
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
        <button className="pri" type="submit" disabled={busy}>{busy ? "Sending…" : "Request access"}</button> <span className="msg warn">{err}</span>
      </div>
    </form>
  );
}

export function SignInForm() {
  const router = useNav();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  // Admin setup: the first sign-in with the admin email (or an admin password reset).
  const [setup, setSetup] = useState<{ email: string; first: boolean } | null>(null);

  const startSetup = async (email: string, first: boolean) => {
    setBusy(true);
    const problem = await sendAdminCode(email);
    setBusy(false);
    if (problem === "not_admin") return false;
    if (problem) {
      setMsg(problem);
      return true;
    }
    setSetup({ email, first });
    setMsg("");
    return true;
  };

  if (setup) {
    return (
      <div className="card">
        <h3>{setup.first ? "Set up your admin account" : "Choose a new admin password"}</h3>
        <p className="note">We emailed a 6-digit code to {setup.email}. Enter it below and choose your password. The code works for 15 minutes.</p>
        <form
          className="contact"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const pw = String(f.get("password") ?? "");
            if (pw.length < MIN_PASSWORD) return setMsg(`Choose a password of at least ${MIN_PASSWORD} characters.`);
            if (pw !== String(f.get("password2") ?? "")) return setMsg("The two passwords don't match.");
            setBusy(true);
            const problem = await adminSetup(setup.email, String(f.get("code") ?? ""), pw);
            setBusy(false);
            if (problem) return setMsg(problem);
            router.push("/admin");
          }}
        >
          <div className="w"><label htmlFor="as-code">Code from the email</label><input id="as-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} /></div>
          <div><label htmlFor="as-pw">Admin password</label><input id="as-pw" name="password" type="password" autoComplete="new-password" /></div>
          <div><label htmlFor="as-pw2">Repeat it</label><input id="as-pw2" name="password2" type="password" autoComplete="new-password" /></div>
          <div className="w">
            <button className="pri" type="submit" disabled={busy}>{busy ? "Saving…" : "Save and sign in"}</button>{" "}
            <button type="button" className="linkish" onClick={() => startSetup(setup.email, setup.first)}>Send a new code</button>
            <p className="msg warn">{msg}</p>
          </div>
        </form>
      </div>
    );
  }

  if (DEMO) {
    return (
      <div className="card">
        <h3>This is the demo</h3>
        <p>No password needed. The demo opens a sample workspace that lives in your browser.</p>
        <div className="acts" style={{ marginTop: 12 }}>
          <Link className="btn pri" href="/app">Open the demo workspace</Link>
          <Link className="btn" href="/admin">See the admin screen</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="card">
      <form
        className="contact"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const email = String(f.get("email") ?? "").trim();
          setBusy(true);
          const a = await signIn(email, String(f.get("password") ?? ""));
          setBusy(false);
          if (a === "admin_setup") return void startSetup(email, true);
          if (typeof a === "string") return setMsg(a);
          if (a.status === "pending") {
            await signOut();
            return setMsg("Your request is still waiting for approval. We'll let you know as soon as it's approved.");
          }
          if (a.status !== "approved") {
            await signOut();
            return setMsg("This account is not active. Contact Head Start Solutions to restore access.");
          }
          router.push(a.admin ? "/admin" : "/app");
        }}
      >
        <div className="w"><label htmlFor="si-email">Work email</label><input id="si-email" name="email" type="email" autoComplete="email" /></div>
        <div className="w"><label htmlFor="si-pw">Password</label><input id="si-pw" name="password" type="password" autoComplete="current-password" /></div>
        <div className="w">
          <button className="pri" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>{" "}
          <button
            type="button"
            className="linkish"
            onClick={async () => {
              const email = (document.getElementById("si-email") as HTMLInputElement).value.trim();
              if (email && (await startSetup(email, false))) return;
              setForgot(true);
            }}
          >
            Forgot your password?
          </button>
          {forgot && <p className="note">Email Head Start Solutions and we&apos;ll send you a link to choose a new password.</p>}
          <p className="msg warn">{msg}</p>
        </div>
      </form>
      <p className="note">First time here? <Link href="/request-access">Request access</Link>. You stay signed in on this device until you sign out.</p>
    </div>
  );
}

/** The page a one-time password link (made on the admin screen) opens. */
export function ResetPasswordForm() {
  const router = useNav();
  const [msg, setMsg] = useState("");
  const [token, setToken] = useState("");
  useEffect(() => setToken(new URLSearchParams(window.location.search).get("token") ?? ""), []);
  return (
    <form
      className="contact card"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const pw = String(f.get("password") ?? "");
        if (pw.length < MIN_PASSWORD) return setMsg(`Choose a password of at least ${MIN_PASSWORD} characters.`);
        if (pw !== String(f.get("password2") ?? "")) return setMsg("The two passwords don't match.");
        const problem = await setPasswordWithLink(token, pw);
        if (problem) return setMsg(problem);
        router.push("/app");
      }}
    >
      <div className="w"><label htmlFor="rp-pw">New password</label><input id="rp-pw" name="password" type="password" autoComplete="new-password" /></div>
      <div className="w"><label htmlFor="rp-pw2">Repeat it</label><input id="rp-pw2" name="password2" type="password" autoComplete="new-password" /></div>
      <div className="w"><button className="pri" type="submit" disabled={!token}>Save password</button> <span className="msg warn">{token ? msg : "This page needs the link Head Start Solutions sent you."}</span></div>
    </form>
  );
}
