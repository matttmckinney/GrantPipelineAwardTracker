import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/server/db";
import { currentAccount, sameOrigin, type AccountRow } from "@/lib/server/session";
import { cleanGrant, cleanSettings } from "@/lib/grants/model";
import { allObligations } from "@/lib/grants/compliance";
import { toIcs } from "@/lib/grants/ics";
import type { Grant } from "@/lib/grants/types";

// The organization's grants. Everyone approved under the same organization name shares them.
//   GET  /api/data/state          grants, settings and teammates
//   GET  /api/data/calendar       .ics file of every dated obligation
//   POST /api/data/save           { grant }        create or update one grant
//   POST /api/data/delete         { id }
//   POST /api/data/settings       { settings }

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const orgKey = (a: Pick<AccountRow, "org">) => a.org.trim().toLowerCase();

async function member() {
  if (!sql) return { error: json({ error: "not_configured" }, 503) };
  try {
    await ensureSchema();
  } catch {
    return { error: json({ error: "database_unavailable" }, 503) };
  }
  const me = await currentAccount();
  if (!me) return { error: json({ error: "signed_out" }, 401) };
  if (me.status !== "approved") return { error: json({ error: "not_approved" }, 403) };
  return { me, org: orgKey(me) };
}

async function load(org: string) {
  const rows = (await sql!`select data from grants where org_key = ${org} order by updated_at desc`) as { data: Grant }[];
  const s = (await sql!`select data from org_settings where org_key = ${org}`) as { data: unknown }[];
  return { grants: rows.map((r) => r.data), settings: cleanSettings(s[0]?.data ?? {}) };
}

export async function GET(_req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const m = await member();
  if ("error" in m) return m.error;
  const { grants, settings } = await load(m.org);
  if (action === "state") {
    const team = (await sql!`select name, email, title from accounts where lower(trim(org)) = ${m.org} and status = 'approved' order by name`) as { name: string; email: string; title: string }[];
    return json({ grants, settings, team });
  }
  if (action === "calendar") {
    const ics = toIcs(allObligations(grants, settings), `${m.me.org} grant deadlines`);
    return new NextResponse(ics, {
      headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="grant-deadlines.ics"', "Cache-Control": "no-store" },
    });
  }
  return json({ error: "not_found" }, 404);
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const m = await member();
  if ("error" in m) return m.error;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const who = m.me.name || m.me.email;

  if (action === "save") {
    const g = cleanGrant(body.grant);
    if (!g) return json({ error: "That record couldn't be read." }, 400);
    // A grant id belongs to one organization; never let another org overwrite it.
    const rows = await sql!`insert into grants (id, org_key, data, updated_by, updated_at) values (${g.id}, ${m.org}, ${JSON.stringify(g)}::jsonb, ${who}, now())
      on conflict (id) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()
      where grants.org_key = excluded.org_key returning id`;
    if (!rows.length) return json({ error: "forbidden" }, 403);
    return json({ grant: g });
  }

  if (action === "delete") {
    await sql!`delete from grants where id = ${String(body.id ?? "")} and org_key = ${m.org}`;
    return json({ ok: true });
  }

  if (action === "settings") {
    const s = cleanSettings(body.settings);
    await sql!`insert into org_settings (org_key, data) values (${m.org}, ${JSON.stringify(s)}::jsonb)
      on conflict (org_key) do update set data = excluded.data`;
    return json({ settings: s });
  }

  return json({ error: "not_found" }, 404);
}
