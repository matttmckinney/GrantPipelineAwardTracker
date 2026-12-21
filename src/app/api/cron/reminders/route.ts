import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/server/db";
import { sendMail } from "@/lib/server/mail";
import { allObligations, obligationStatus, KIND_LABEL } from "@/lib/grants/compliance";
import { cleanSettings } from "@/lib/grants/model";
import { daysBetween, fmtDate, today } from "@/lib/grants/dates";
import type { Grant } from "@/lib/grants/types";

// Daily reminder run, called by Vercel Cron (vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set in the project.
// Each organization gets at most one email a day, and only when something is due in exactly
// 7 days, due today, newly overdue (1 day late), or on Mondays (weekly digest of the next 30 days).
// Emails go out only after a sending domain is verified in Resend (RESEND_FROM set), because
// Resend's test sender can only email the account owner.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!sql) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) return NextResponse.json({ skipped: "Set RESEND_API_KEY and RESEND_FROM (verified domain) to send reminders." });
  await ensureSchema();
  const t = today();
  const monday = new Date(`${t}T00:00:00Z`).getUTCDay() === 1;
  const orgs = (await sql`select distinct lower(trim(org)) as org_key from accounts where status = 'approved' and org <> ''`) as { org_key: string }[];
  const origin = new URL(req.url).origin;
  let sent = 0;
  for (const { org_key } of orgs) {
    const s = (await sql`select data, last_digest from org_settings where org_key = ${org_key}`) as { data: unknown; last_digest: string | null }[];
    const settings = cleanSettings(s[0]?.data ?? {});
    if (!settings.reminderEmails) continue;
    if (s[0]?.last_digest && String(s[0].last_digest).slice(0, 10) === t) continue;
    const grants = ((await sql`select data from grants where org_key = ${org_key}`) as { data: Grant }[]).map((r) => r.data);
    const items = allObligations(grants, settings)
      .map((o) => ({ ...o, status: obligationStatus(o, grants, t), days: daysBetween(t, o.date) }))
      .filter((o) => o.status !== "done");
    const trigger = items.some((o) => o.days === 7 || o.days === 0 || o.days === -1);
    if (!trigger && !monday) continue;
    const list = items.filter((o) => o.days <= 30 && o.days >= -30);
    if (!list.length) continue;
    const rows = list
      .map(
        (o) =>
          `<tr><td style="padding:6px 12px 6px 0;color:${o.days < 0 ? "#c2412d" : o.days <= 14 ? "#a8620b" : "#333"}">${fmtDate(o.date)}${o.days < 0 ? ` (${-o.days} days late)` : o.days === 0 ? " (today)" : ""}</td><td style="padding:6px 12px 6px 0">${esc(o.grantTitle)}</td><td style="padding:6px 0">${esc(KIND_LABEL[o.kind])}: ${esc(o.label)}</td></tr>`,
      )
      .join("");
    const html = `<div style="font-family:sans-serif;font-size:14px"><h2 style="color:#0e7041">Grant deadlines for the next 30 days</h2><table>${rows}</table><p><a href="${origin}/app/calendar">Open the calendar</a> to mark items done.</p><p style="color:#777">Turn these emails off in Settings.</p></div>`;
    const people = (await sql`select email from accounts where lower(trim(org)) = ${org_key} and status = 'approved'`) as { email: string }[];
    for (const p of people) if (await sendMail(p.email, `Grant deadlines: ${list.filter((o) => o.days <= 14).length} in the next 2 weeks`, html)) sent++;
    await sql`insert into org_settings (org_key, data, last_digest) values (${org_key}, ${JSON.stringify(settings)}::jsonb, ${t})
      on conflict (org_key) do update set last_digest = excluded.last_digest`;
  }
  return NextResponse.json({ ok: true, sent });
}
