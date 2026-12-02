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
