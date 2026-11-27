export function formatPrice(price: number | string) {
  const value = typeof price === "string" ? Number(price) : price;
  if (!Number.isFinite(value) || value <= 0) return "Free";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 60 * 60 * 24 * 365],
  ["month", 60 * 60 * 24 * 30],
  ["week", 60 * 60 * 24 * 7],
  ["day", 60 * 60 * 24],
  ["hour", 60 * 60],
  ["minute", 60],
];

/** "3 hours ago", "just now" … `now` is passed in so callers control when the clock is read. */
export function timeAgo(date: string | Date, now: number) {
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit);
  }
  return "just now";
}

export function initials(email: string) {
  return (email.trim()[0] ?? "?").toUpperCase();
}

/** Relative time against the current clock. Call only where rendering happens per request. */
export function timeAgoFromNow(date: string | Date) {
  return timeAgo(date, Date.now());
}
