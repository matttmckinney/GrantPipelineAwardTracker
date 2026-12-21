// Sign-in API for the browser. Accounts live in the app's Vercel Postgres database
// (passwords hashed with scrypt, sessions in an HttpOnly cookie for 90 days).

export type AccessStatus = "pending" | "approved" | "paused" | "declined";
export type Plan = "Member" | "Partner";

export interface Account {
  email: string;
  name: string;
  org: string;
  title: string;
  programs: string;
  note: string;
  status: AccessStatus;
  plan?: Plan;
  admin?: boolean;
  requestedAt: string;
  decidedAt?: string;
  lastSignInAt?: string;
}

async function call(path: string, body?: unknown) {
  const res = await fetch(`/api/auth/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, status: 0, data: { error: "Can't reach the server. Check your connection." } };
  const data = await res.json().catch(() => ({}));
  if (res.status === 503) data.error = "Accounts aren't switched on yet: connect a Postgres database to this project in Vercel (Storage tab).";
  return { ok: res.ok, status: res.status, data };
}

export async function getAccount(): Promise<Account | null> {
  const r = await call("me");
  return r.data.account ?? null;
}

export type RequestFields = Omit<Account, "status" | "requestedAt">;

export async function requestAccount(req: RequestFields & { website?: string }, password: string): Promise<string | null> {
  const r = await call("register", { ...req, password });
  return r.ok ? null : r.data.error ?? "Something went wrong. Please try again.";
}

export async function sendAdminCode(email: string): Promise<string | null> {
  const r = await call("admin-code", { email });
  return r.ok ? null : r.data.error ?? "The code couldn't be sent.";
}

export async function adminSetup(email: string, code: string, password: string): Promise<string | null> {
  const r = await call("admin-setup", { email, code, password });
  return r.ok ? null : r.data.error ?? "That didn't work.";
}

export async function signIn(email: string, password: string): Promise<Account | string> {
  const r = await call("login", { email, password });
  return r.ok ? (r.data.account as Account) : r.data.error ?? "Sign-in failed. Please try again.";
}

export async function signOut() {
  await call("logout", {});
}

export async function setPasswordWithLink(token: string, password: string): Promise<string | null> {
  const r = await call("reset", { token, password });
  return r.ok ? null : r.data.error ?? "That didn't work. Please try again.";
}

export async function listAccounts(): Promise<Account[]> {
  const r = await call("accounts");
  return r.data.accounts ?? [];
}

export async function decide(email: string, status: AccessStatus, plan?: Plan): Promise<string | null> {
  const r = await call("decide", { email, status, plan });
  return r.ok ? null : r.data.error ?? "That didn't save.";
}

export async function removeAccount(email: string): Promise<string | null> {
  const r = await call("remove", { email });
  return r.ok ? null : r.data.error ?? "That didn't work.";
}

export async function makeResetLink(email: string): Promise<string> {
  const r = await call("reset-link", { email });
  return r.data.link ?? "";
}
