// Explicit UTC minute input avoids implicit device time-zone/DST conversion.
export function utcMinuteField(value: string | null): string {
  if (value === null) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toISOString().slice(0, 16);
}
export function parseUtcMinute(value: string): string | null {
  if (value === "") return null;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/.test(value) || value.startsWith("0000-")) throw new Error("Invalid UTC minute");
  const date = new Date(value + ":00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== value) throw new Error("Invalid UTC minute");
  return date.toISOString();
}

// Handbook C-02 (December 2026): the editor uses the device's local time, like every display.
// Stored values stay ISO UTC. A time that does not exist locally (the hour skipped when
// summer time starts) is refused instead of silently moved.
const pad = (n: number) => String(n).padStart(2, "0");
export function localMinuteField(value: string | null): string {
  if (value === null) return "";
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function parseLocalMinute(value: string): string | null {
  if (value === "") return null;
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})$/.exec(value);
  if (!m || value.startsWith("0000-")) throw new Error("Invalid local minute");
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  if (!Number.isFinite(d.getTime()) || localMinuteField(d.toISOString()) !== value) throw new Error("Invalid local minute");
  return d.toISOString();
}
