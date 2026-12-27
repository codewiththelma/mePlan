/* Dates are saved as "2026-12-24" and times as "09:30", in the phone's own time zone */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromKey = (key) => new Date(key + "T12:00:00");
export const shift = (key, n) => { const d = fromKey(key); d.setDate(d.getDate() + n); return dayKey(d); };
export const between = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
/* Monday = 0 */
export const weekday = (key) => (fromKey(key).getDay() + 6) % 7;
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const DAY_IDS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const show = (key, opts = { day: "numeric", month: "short" }) => fromKey(key).toLocaleDateString("en-GB", opts).replace(",", "");
export const mins = (t) => { const [h, m] = String(t || "").split(":").map(Number); return h * 60 + (m || 0); };
export const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();

/* "4 to 13 February", or "28 January to 3 February" */
export function range(a, b) {
  const long = { day: "numeric", month: "long" };
  const year = b.slice(0, 4) === dayKey().slice(0, 4) ? "" : ` ${b.slice(0, 4)}`;
  if (a === b) return show(a, long) + year;
  return `${a.slice(0, 7) === b.slice(0, 7) ? fromKey(a).getDate() : show(a, long)} to ${show(b, long)}${year}`;
}

/* Does an event (which may repeat) fall on this day? */
export function happensOn(e, key) {
  if (!e.date || key < e.date) return false;
  if ((e.until && key > e.until) || e.skip?.includes(key)) return false;
  if (key === e.date) return true;
  if (e.endDate && !e.repeat) return key <= e.endDate; // lasts a few days
  const [y, m, d] = key.split("-").map(Number), [, em, ed] = e.date.split("-").map(Number);
  // The 31st falls on the last day of shorter months
  const day = Math.min(ed, daysInMonth(y, m - 1)) === d;
  if (e.repeat === "weekly") return weekday(key) === weekday(e.date);
  if (e.repeat === "monthly") return day;
  if (e.repeat === "yearly") return m === em && day;
  return false;
}
