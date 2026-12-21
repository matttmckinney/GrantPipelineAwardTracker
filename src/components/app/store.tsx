"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getAccount, type Account } from "@/lib/auth";
import { today } from "@/lib/grants/dates";
import { newId } from "@/lib/grants/model";
import { DEFAULT_SETTINGS, type Grant, type OrgSettings } from "@/lib/grants/types";
import { cleanGrant, cleanSettings } from "@/lib/grants/model";
import { sampleWorkspace } from "@/lib/grants/sample";
import { DEMO } from "@/lib/nav";

// Demo copy: the workspace lives in this browser's storage, seeded with sample data.
const DEMO_KEY = "grant-pipeline-demo-v1";
type DemoState = { grants: Grant[]; settings: OrgSettings };
export function demoLoad(): DemoState {
  try {
    const s = JSON.parse(localStorage.getItem(DEMO_KEY) || "null");
    if (s?.grants) return s;
  } catch {}
  const fresh = sampleWorkspace();
  localStorage.setItem(DEMO_KEY, JSON.stringify(fresh));
  return fresh;
}
export function demoReset() {
  localStorage.removeItem(DEMO_KEY);
}
function demoPost(path: string, body: Record<string, unknown>) {
  const s = demoLoad();
  if (path === "save") {
    const g = cleanGrant(body.grant)!;
    s.grants = [g, ...s.grants.filter((x) => x.id !== g.id)];
  } else if (path === "delete") s.grants = s.grants.filter((x) => x.id !== body.id);
  else if (path === "settings") s.settings = cleanSettings(body.settings);
  localStorage.setItem(DEMO_KEY, JSON.stringify(s));
  return { settings: s.settings };
}

export interface Teammate {
  name: string;
  email: string;
  title: string;
}

interface Store {
  me: Account;
  grants: Grant[];
  settings: OrgSettings;
  team: Teammate[];
  today: string;
  saving: boolean;
  error: string;
  get: (id: string) => Grant | undefined;
  /** Changes a grant right away on screen and saves it a moment later. */
  update: (id: string, patch: Partial<Grant> | ((g: Grant) => Partial<Grant>), note?: string) => void;
  add: (g: Grant) => Promise<void>;
  remove: (id: string) => Promise<void>;
  saveSettings: (s: OrgSettings) => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside Workspace");
  return s;
}

async function post(path: string, body: Record<string, unknown>) {
  if (DEMO) return demoPost(path, body);
  const res = await fetch(`/api/data/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" }).catch(() => null);
  if (!res) throw new Error("Can't reach the server. Your last change may not be saved.");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error === "signed_out" ? "You've been signed out. Sign in again to keep saving." : data.error || "That didn't save.");
  return data;
}

type Phase = { k: "loading" } | { k: "out" } | { k: "pending"; me: Account } | { k: "error"; msg: string } | { k: "ready" };

export function Workspace({ children, gate }: { children: React.ReactNode; gate: (p: Phase) => React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ k: "loading" });
  const [me, setMe] = useState<Account | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [settings, setSettings] = useState<OrgSettings>(DEFAULT_SETTINGS);
  const [team, setTeam] = useState<Teammate[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const latest = useRef(new Map<string, Grant>());
  const [day] = useState(() => today());

  useEffect(() => {
    (async () => {
      const a = await getAccount().catch(() => null);
      if (!a) return setPhase({ k: "out" });
      if (a.status !== "approved") return setPhase({ k: "pending", me: a });
      setMe(a);
      if (DEMO) {
        const d = demoLoad();
        setGrants(d.grants);
        setSettings({ ...DEFAULT_SETTINGS, ...d.settings });
        setTeam([{ name: a.name, email: a.email, title: a.title }]);
        return setPhase({ k: "ready" });
      }
      const res = await fetch("/api/data/state", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      if (!res?.ok || !data) return setPhase({ k: "error", msg: data?.error === "not_configured" ? "The database isn't connected yet." : "Your workspace couldn't be loaded. Refresh to try again." });
      setGrants(data.grants);
      setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      setTeam(data.team);
      setPhase({ k: "ready" });
    })();
  }, []);

  const flush = useCallback(async (id: string) => {
    const g = latest.current.get(id);
    if (!g) return;
    latest.current.delete(id);
    setSaving(true);
    try {
      await post("save", { grant: g });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }, []);

  // Save anything still waiting when the page is closed.
  useEffect(() => {
    const t = timers.current;
    const l = latest.current;
    const out = () => {
      for (const g of l.values()) if (DEMO) demoPost("save", { grant: g }); else navigator.sendBeacon?.("/api/data/save", new Blob([JSON.stringify({ grant: g })], { type: "application/json" }));
    };
    window.addEventListener("pagehide", out);
    return () => {
      window.removeEventListener("pagehide", out);
      for (const id of t.keys()) void flush(id);
    };
  }, [flush]);

  const who = me?.name || me?.email || "";
  const update: Store["update"] = useCallback(
    (id, patch, note) => {
      setGrants((all) =>
        all.map((g) => {
          if (g.id !== id) return g;
          const p = typeof patch === "function" ? patch(g) : patch;
          const now = new Date().toISOString();
          const log = note ? [...g.log, { id: newId("l"), at: now, by: who, text: note }] : g.log;
          const next = { ...g, ...p, log, updatedAt: now, touchedAt: now };
          latest.current.set(id, next);
          clearTimeout(timers.current.get(id));
          timers.current.set(id, setTimeout(() => void flush(id), 700));
          return next;
        }),
      );
    },
    [flush, who],
  );

  const store = useMemo<Store | null>(
    () =>
      me
        ? {
            me,
            grants,
            settings,
            team,
            today: day,
            saving,
            error,
            get: (id) => grants.find((g) => g.id === id),
            update,
            add: async (g) => {
              const now = new Date().toISOString();
              const withLog = { ...g, log: [{ id: newId("l"), at: now, by: who, text: "Created" }] };
              setGrants((all) => [withLog, ...all]);
              try {
                await post("save", { grant: withLog });
                setError("");
              } catch (e) {
                setError((e as Error).message);
              }
            },
            remove: async (id) => {
              clearTimeout(timers.current.get(id));
              latest.current.delete(id);
              setGrants((all) => all.filter((g) => g.id !== id));
              try {
                await post("delete", { id });
              } catch (e) {
                setError((e as Error).message);
              }
            },
            saveSettings: async (s) => {
              setSettings(s);
              try {
                const r = await post("settings", { settings: s });
                setSettings(r.settings);
                setError("");
              } catch (e) {
                setError((e as Error).message);
              }
            },
          }
        : null,
    [me, grants, settings, team, day, saving, error, update, who],
  );

  if (phase.k !== "ready" || !store) return <>{gate(phase)}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
