"use client";

import { useEffect, useState } from "react";

/** A number input that keeps what the person types until they leave the field. */
export function NumberField({ value, onChange, id, prefix, step, min = 0, placeholder }: { value: number; onChange: (n: number) => void; id?: string; prefix?: string; step?: number; min?: number; placeholder?: string }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => setText(value ? String(value) : ""), [value]);
  return (
    <div style={{ position: "relative" }}>
      {prefix && <span style={{ position: "absolute", left: 12, top: 10, color: "var(--mute)", fontSize: 15 }}>{prefix}</span>}
      <input
        id={id}
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        step={step}
        style={prefix ? { paddingLeft: 26 } : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const n = Number(text.replace(/[$,\s]/g, ""));
          const v = Number.isFinite(n) ? Math.max(min, n) : 0;
          setText(v ? String(v) : "");
          if (v !== value) onChange(v);
        }}
      />
    </div>
  );
}

/** A text input that saves when the person pauses or leaves the field. */
export function TextField({ value, onChange, id, placeholder, area, type }: { value: string; onChange: (s: string) => void; id?: string; placeholder?: string; area?: boolean; type?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => text !== value && onChange(text);
  return area ? (
    <textarea id={id} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={commit} />
  ) : (
    <input id={id} type={type} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />
  );
}

export function Field({ label, htmlFor, help, children, wide }: { label: string; htmlFor?: string; help?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "w" : undefined}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {help && <p className="help">{help}</p>}
    </div>
  );
}

export const pct = (n: number | null | undefined, d = 0) => (n === null || n === undefined || !Number.isFinite(n) ? "–" : `${n.toFixed(d)}%`);

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
