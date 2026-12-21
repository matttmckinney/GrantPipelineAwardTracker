// Calendar file (.ics) so deadlines show up in Outlook, Google Calendar or Apple Calendar.
import { addDays } from "./dates";
import type { Obligation } from "./compliance";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => {
  const out: string[] = [];
  let s = line;
  while (s.length > 74) {
    out.push(s.slice(0, 74));
    s = " " + s.slice(74);
  }
  out.push(s);
  return out.join("\r\n");
};

export function toIcs(items: Obligation[], name = "Grant deadlines", stamp = new Date()) {
  const dt = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Head Start Solutions//Grant Pipeline//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(name)}`];
  for (const o of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${o.key.replace(/[^A-Za-z0-9:._-]/g, "")}@grant-pipeline`,
      `DTSTAMP:${dt}`,
      `DTSTART;VALUE=DATE:${o.date.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${addDays(o.date, 1).replace(/-/g, "")}`,
      fold(`SUMMARY:${esc(`${o.grantTitle}: ${o.label}`)}`),
      ...(o.rule ? [fold(`DESCRIPTION:${esc(o.rule)}`)] : []),
      "BEGIN:VALARM",
      "TRIGGER:-P7D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(o.label)}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
