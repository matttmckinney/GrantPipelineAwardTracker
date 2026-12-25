import "server-only";
import { Pool } from "pg";

// The Postgres database Vercel adds from its Storage tab (Neon). Connecting it to the
// project sets DATABASE_URL (or POSTGRES_URL) automatically; nothing else to configure.
// Vercel may prefix the names with the connection name (e.g. STORAGE_DATABASE_URL).
function findUrl() {
  const env = process.env;
  if (env.DATABASE_URL || env.POSTGRES_URL) return env.DATABASE_URL || env.POSTGRES_URL;
  const key =
    Object.keys(env).find((k) => k.endsWith("_DATABASE_URL")) ??
    Object.keys(env).find((k) => k.endsWith("_POSTGRES_URL"));
  return key ? env[key] : undefined;
}
const url = findUrl();
const local = !!url && /@(localhost|127\.0\.0\.1)[:/]/.test(url);

const pool = url ? new Pool({ connectionString: url, max: 3, ssl: local ? undefined : { rejectUnauthorized: false } }) : null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<any[]>;

/** sql`select ... where x = ${value}`: values are always sent as parameters, never pasted into the SQL. */
export const sql: Query | null = pool
  ? async (strings, ...values) => {
      const text = strings.reduce((acc, s, i) => acc + s + (i < values.length ? `$${i + 1}` : ""), "");
      return (await pool.query(text, values)).rows;
    }
  : null;

let ready: Promise<void> | null = null;

/** Creates the tables on first use, so there is no setup script to run. */
export function ensureSchema(): Promise<void> {
  const db = sql;
  if (!db) return Promise.reject(new Error("no database"));
  if (!ready) {
    ready = (async () => {
      await db`create table if not exists accounts (
        email text primary key,
        password_hash text not null,
        name text not null default '',
        org text not null default '',
        title text not null default '',
        programs text not null default '',
        note text not null default '',
        status text not null default 'pending',
        plan text,
        is_admin boolean not null default false,
        failed_logins int not null default 0,
        locked_until timestamptz,
        requested_at timestamptz not null default now(),
        decided_at timestamptz
      )`;
      await db`alter table accounts add column if not exists last_sign_in_at timestamptz`;
      await db`create table if not exists sessions (
        token_hash text primary key,
        email text not null references accounts(email) on delete cascade,
        expires_at timestamptz not null
      )`;
      await db`create table if not exists admin_codes (
        email text primary key,
        code_hash text not null,
        attempts int not null default 0,
        expires_at timestamptz not null
      )`;
      // One row per grant opportunity or award, shared by everyone in the organization.
      await db`create table if not exists grants (
        id text primary key,
        org_key text not null,
        data jsonb not null,
        updated_by text not null default '',
        updated_at timestamptz not null default now()
      )`;
      await db`create index if not exists grants_org on grants (org_key)`;
      await db`create table if not exists org_settings (
        org_key text primary key,
        data jsonb not null default '{}'::jsonb,
        last_digest date
      )`;
      await db`create table if not exists reset_tokens (
        token_hash text primary key,
        email text not null references accounts(email) on delete cascade,
        expires_at timestamptz not null
      )`;
      // Which organization each account belongs to. New organizations get a random key when they
      // are approved; accounts approved before keys existed keep the one made from their name.
      await db`create table if not exists organizations (
        org_key text primary key,
        name text not null default '',
        created_at timestamptz not null default now()
      )`;
      await db`alter table accounts add column if not exists org_key text`;
      await db`create index if not exists accounts_org on accounts (org_key)`;
      await db`update accounts set org_key = coalesce(nullif(lower(trim(org)), ''), 'user:' || email)
        where org_key is null and status in ('approved', 'paused')`;
      await db`insert into organizations (org_key, name)
        select org_key, min(trim(org)) from accounts where org_key is not null group by org_key
        on conflict (org_key) do nothing`;
      await db`insert into organizations (org_key, name) select distinct org_key, org_key from grants on conflict (org_key) do nothing`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}
