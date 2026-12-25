import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/server/db";
import { notifyHss, sendMail } from "@/lib/server/mail";
import { randomInt } from "node:crypto";
import { createOrg, findLikelyOrgs, orgByKey } from "@/lib/server/organizations";
import { hashPassword, isAdminEmail, newToken, sha256, verifyPassword } from "@/lib/server/security";
import { type AccountRow, currentAccount, endSession, sameOrigin, startSession, toPublic } from "@/lib/server/session";

// Member accounts, stored in the project's Vercel Postgres database.
//   GET  /api/auth/me          the signed-in account, or null
//   POST /api/auth/register    request access with a password (pending until approved)
//   POST /api/auth/login       email + password; sets a 90-day HttpOnly cookie
//   POST /api/auth/logout
//   POST /api/auth/reset       set a new password with a one-time link from an admin
//   GET  /api/auth/accounts    admin: every account
//   POST /api/auth/decide      admin: approve, decline, pause
//   POST /api/auth/reset-link  admin: make a one-time password link for a member
//   POST /api/auth/remove      admin: delete an account

const MIN_PASSWORD = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const str = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);

async function ready() {
  if (!sql) return json({ error: "not_configured" }, 503);
  try {
    await ensureSchema();
    return null;
  } catch {
    return json({ error: "database_unavailable" }, 503);
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const bad = await ready();
  if (bad) return bad;
  const me = await currentAccount();
  if (action === "me") return json({ account: me ? toPublic(me) : null });
  if (action === "accounts") {
    if (!me?.is_admin || me.status !== "approved") return json({ error: "forbidden" }, 403);
    const rows = (await sql!`select * from accounts order by requested_at desc`) as AccountRow[];
    return json({ accounts: rows.map(toPublic) });
  }
  return json({ error: "not_found" }, 404);
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const bad = await ready();
  if (bad) return bad;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const db = sql!;

  if (action === "register") {
    const email = str(body.email, 200).toLowerCase();
    const password = String(body.password ?? "");
    const name = str(body.name, 200);
    const org = str(body.org, 200);
    if (str(body.website)) return json({ ok: true }); // bot trap
    if (!name || !org || !EMAIL.test(email)) return json({ error: "Please add your name, organization and a work email." }, 400);
    if (password.length < MIN_PASSWORD) return json({ error: `Choose a password of at least ${MIN_PASSWORD} characters.` }, 400);
    if (isAdminEmail(email)) return json({ error: "admin_email" }, 400); // admins set up on the sign-in page
    const hash = await hashPassword(password);
    const rows = await db`
      insert into accounts (email, password_hash, name, org, title, programs, note)
      values (${email}, ${hash}, ${name}, ${org}, ${str(body.title, 200)}, ${str(body.programs, 1000)}, ${str(body.note, 2000)})
      on conflict (email) do nothing returning email`;
    if (!rows.length) return json({ error: "An account with this email already exists. Sign in instead." }, 409);
    await notifyHss(`Grant Pipeline access request: ${org}`, "New access request", [
      ["Name", name], ["Role or title", str(body.title)], ["Organization", org], ["Email", email],
      ["Grants applied for each year", str(body.programs, 1000)], ["What they want help with", str(body.note, 2000)],
      ["Review it at", `${new URL(req.url).origin}/admin`],
    ], email);
    return json({ ok: true });
  }

  // Admin first-time setup and admin password resets: a 6-digit code is emailed to the
  // admin address itself, so only someone with that inbox can set the admin password.
  if (action === "admin-code") {
    const email = str(body.email, 200).toLowerCase();
    if (!isAdminEmail(email)) return json({ error: "not_admin" }, 400);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db`insert into admin_codes (email, code_hash, attempts, expires_at) values (${email}, ${sha256(code)}, 0, now() + interval '15 minutes')
      on conflict (email) do update set code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at`;
    const sent = await sendMail(
      email,
      `Your Grant Pipeline admin code: ${code}`,
      `<p style="font-family:sans-serif">Your code to set the Grant Pipeline admin password is</p><p style="font-family:monospace;font-size:28px;letter-spacing:4px"><b>${code}</b></p><p style="font-family:sans-serif;color:#555">It works for 15 minutes. If you didn't ask for it, ignore this email.</p>`,
    );
    if (!sent) return json({ error: "The code email couldn't be sent. Check RESEND_API_KEY in Vercel." }, 502);
    return json({ ok: true });
  }

  if (action === "admin-setup") {
    const email = str(body.email, 200).toLowerCase();
    const password = String(body.password ?? "");
    if (!isAdminEmail(email)) return json({ error: "not_admin" }, 400);
    if (password.length < MIN_PASSWORD) return json({ error: `Choose a password of at least ${MIN_PASSWORD} characters.` }, 400);
    const codes = (await db`update admin_codes set attempts = attempts + 1 where email = ${email} and expires_at > now() returning code_hash, attempts`) as { code_hash: string; attempts: number }[];
    const c = codes[0];
    if (!c || c.attempts > 5 || c.code_hash !== sha256(str(body.code, 20))) return json({ error: "That code isn't right or has expired. Send a new one." }, 400);
    await db`delete from admin_codes where email = ${email}`;
    const hash = await hashPassword(password);
    await db`insert into organizations (org_key, name) values ('head start solutions', 'Head Start Solutions') on conflict (org_key) do nothing`;
    await db`insert into accounts (email, password_hash, name, org, org_key, title, status, plan, is_admin, decided_at)
      values (${email}, ${hash}, ${str(body.name, 200)}, 'Head Start Solutions', 'head start solutions', 'Administrator', 'approved', 'Partner', true, now())
      on conflict (email) do update set password_hash = excluded.password_hash, org_key = coalesce(accounts.org_key, excluded.org_key),
        status = 'approved', is_admin = true, failed_logins = 0, locked_until = null`;
    await db`delete from sessions where email = ${email}`;
    await db`update accounts set last_sign_in_at = now() where email = ${email}`;
    await startSession(email);
    return json({ ok: true });
  }

  if (action === "login") {
    const email = str(body.email, 200).toLowerCase();
    const rows = (await db`select * from accounts where email = ${email}`) as AccountRow[];
    const a = rows[0];
    const wrong = json({ error: "That email and password don't match." }, 401);
    if (!a && isAdminEmail(email)) return json({ error: "admin_setup" }, 409); // first sign-in: set the admin password
    if (!a) {
      await verifyPassword("x", "scrypt$00$00"); // similar timing whether or not the account exists
      return wrong;
    }
    if (a.locked_until && new Date(a.locked_until) > new Date()) return json({ error: "Too many tries. Wait 15 minutes and try again." }, 429);
    if (!(await verifyPassword(String(body.password ?? ""), a.password_hash))) {
      await db`update accounts set failed_logins = failed_logins + 1,
        locked_until = case when failed_logins + 1 >= 8 then now() + interval '15 minutes' else null end
        where email = ${email}`;
      return wrong;
    }
    await db`update accounts set failed_logins = 0, locked_until = null where email = ${email}`;
    // An account made before its email was listed as an admin confirms the email with a code first.
    if (isAdminEmail(email) && (!a.is_admin || a.status !== "approved")) return json({ error: "admin_setup" }, 409);
    await db`update accounts set last_sign_in_at = now() where email = ${email}`;
    await startSession(email);
    return json({ account: toPublic(a) });
  }

  if (action === "logout") {
    await endSession();
    return json({ ok: true });
  }

  if (action === "reset") {
    const token = str(body.token, 200);
    const password = String(body.password ?? "");
    if (password.length < MIN_PASSWORD) return json({ error: `Choose a password of at least ${MIN_PASSWORD} characters.` }, 400);
    const rows = (await db`delete from reset_tokens where token_hash = ${sha256(token)} and expires_at > now() returning email`) as { email: string }[];
    if (!rows.length) return json({ error: "This link has expired or was already used. Ask Head Start Solutions for a new one." }, 400);
    await db`update accounts set password_hash = ${await hashPassword(password)}, failed_logins = 0, locked_until = null where email = ${rows[0].email}`;
    await db`delete from sessions where email = ${rows[0].email}`;
    await startSession(rows[0].email);
    return json({ ok: true });
  }

  // Everything below is for admins only.
  const me = await currentAccount();
  if (!me?.is_admin || me.status !== "approved") return json({ error: "forbidden" }, 403);
  const email = str(body.email, 200).toLowerCase();

  if (action === "decide") {
    const status = str(body.status);
    const plan = str(body.plan);
    if (!["approved", "declined", "paused", "pending"].includes(status)) return json({ error: "bad status" }, 400);
    if (email === me.email) return json({ error: "You can't change your own access." }, 400);
    // Approval decides whose data the account shares. When an organization that looks the same
    // already exists, the admin says whether this person belongs to it.
    const target = ((await db`select * from accounts where email = ${email}`) as AccountRow[])[0];
    if (!target) return json({ error: "No account for that email." }, 404);
    let key = target.org_key;
    let org = target.org;
    if (status === "approved" && !key) {
      if (body.join !== undefined) {
        const joined = await orgByKey(String(body.join));
        if (!joined) return json({ error: "That organization wasn't found. Refresh and try again." }, 400);
        key = joined.key;
        org = joined.name || org;
      } else {
        const orgs = body.create === true ? [] : await findLikelyOrgs(target.org, email);
        if (orgs.length) return json({ error: "choose_org", orgs }, 409);
        key = await createOrg(target.org);
      }
    }
    await db`update accounts set status = ${status}, org = ${org}, org_key = ${key}, plan = coalesce(${["Member", "Partner"].includes(plan) ? plan : null}, plan), decided_at = now() where email = ${email}`;
    if (status !== "approved") await db`delete from sessions where email = ${email}`;
    return json({ ok: true });
  }

  if (action === "remove") {
    if (email === me.email) return json({ error: "You can't remove your own account." }, 400);
    await db`delete from accounts where email = ${email}`; // sessions and links go with it
    return json({ ok: true });
  }

  if (action === "reset-link") {
    const exists = await db`select 1 from accounts where email = ${email}`;
    if (!exists.length) return json({ error: "No account for that email." }, 404);
    const { token, hash } = newToken();
    await db`delete from reset_tokens where email = ${email}`;
    await db`insert into reset_tokens (token_hash, email, expires_at) values (${hash}, ${email}, now() + interval '3 days')`;
    return json({ link: `${new URL(req.url).origin}/reset-password?token=${token}` });
  }

  return json({ error: "not_found" }, 404);
}
