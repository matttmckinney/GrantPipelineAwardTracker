import "server-only";
import { randomUUID } from "node:crypto";
import { likelyOrgs, type OrgMatch } from "../orgs";
import { sql } from "./db";

// Which organization an account belongs to is a stored key, set when Head Start Solutions
// approves the account. The organization name people type is only a label.

/** Existing organizations the person asking may belong to, for the admin to choose from. */
export async function findLikelyOrgs(org: string, email: string) {
  const rows = (await sql!`
    select o.org_key as key, o.name, coalesce(array_agg(a.email order by a.email) filter (where a.email is not null), '{}') as people
    from organizations o left join accounts a on a.org_key = o.org_key
    group by o.org_key, o.name order by o.name`) as OrgMatch[];
  return likelyOrgs({ org, email }, rows);
}

/** Starts a separate organization and returns its key. */
export async function createOrg(name: string) {
  const key = `org_${randomUUID()}`;
  await sql!`insert into organizations (org_key, name) values (${key}, ${name})`;
  return key;
}

/** One organization by key, or null. Its name is "" when nobody has an account there now. */
export async function orgByKey(key: string) {
  const rows = (await sql!`
    select o.org_key as key, case when exists (select 1 from accounts a where a.org_key = o.org_key) then o.name else '' end as name
    from organizations o where o.org_key = ${key}`) as { key: string; name: string }[];
  return rows[0] ?? null;
}
