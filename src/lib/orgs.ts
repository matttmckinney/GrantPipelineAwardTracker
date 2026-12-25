// Spotting that a new request may come from an organization that already has a workspace.
// This only suggests matches to the Head Start Solutions admin, who makes the choice.

const SUFFIX = new Set(["the", "inc", "incorporated", "llc", "ltd", "corp", "corporation", "co", "company", "nonprofit"]);

/** "The Riverbend Center, Inc." and "riverbend center" give the same result. */
export function plainOrgName(name: string) {
  const words = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const kept = words.filter((w) => !SUFFIX.has(w));
  return (kept.length ? kept : words).join(" ");
}

const SHARED_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "aol.com", "icloud.com", "me.com", "mac.com",
  "proton.me", "protonmail.com", "comcast.net", "att.net", "verizon.net", "sbcglobal.net", "bellsouth.net", "cox.net", "charter.net",
]);

/** The organization's own email domain, or "" for personal mail services. */
export function workDomain(email: string) {
  const d = email.trim().toLowerCase().split("@")[1] ?? "";
  return SHARED_MAIL.has(d) ? "" : d;
}

export interface OrgMatch {
  key: string;
  name: string;
  people: string[];
}

/** Existing organizations with the same name, or with someone on the same work email domain. */
export function likelyOrgs(request: { org: string; email: string }, orgs: OrgMatch[]) {
  const name = plainOrgName(request.org);
  const domain = workDomain(request.email);
  return orgs.filter((o) => (name && plainOrgName(o.name) === name) || (domain && o.people.some((p) => workDomain(p) === domain)));
}
