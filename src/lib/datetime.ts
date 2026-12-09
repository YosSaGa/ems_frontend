// [Technician report simplification, B3] `.toLocaleString()`/
// `.toLocaleTimeString()` with no options render 12-hour AM/PM on any
// US-locale browser (the common case here) -- `hour12: false` is what
// actually forces a 24-hour clock, and it doesn't happen by default.
// Centralized here instead of passed at each call site so every date/time
// display in the app stays consistent by construction.
function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleString(undefined, { hour12: false, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatTime(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleTimeString(undefined, { hour12: false, hour: "2-digit", minute: "2-digit" });
}

export function formatDate(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString();
}
