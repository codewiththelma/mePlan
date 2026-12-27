/* TODAY: what's next, the rest of today, what's coming up, and your next trip */
import { S, eventsOn, itemsOn, lasts, paint } from "./data.js";
import { between, dayKey, mins, nowMins, range, shift, show } from "./dates.js";
import { esc } from "./ui.js";
import { photo } from "./trips.js";
import { goalRow, pinnedGoals } from "./goals.js";

const end = (i) => (i.end ? mins(i.end) : mins(i.start) + 60);
const where = (i) => i.location || (i.kind === "event" && i.repeat ? { weekly: "Every week", monthly: "Every month", yearly: "Every year" }[i.repeat] : "");
const open = (i, day) => `data-act="${i.kind === "class" ? "editSlot" : "editEvent"}" data-id="${esc(i.id)}" data-day="${day}"`;

function inTime(n) {
  if (n < 60) return `in ${n} minute${n === 1 ? "" : "s"}`;
  const h = Math.floor(n / 60);
  return n % 60 ? `in ${h} h ${n % 60} min` : `in ${h} hour${h === 1 ? "" : "s"}`;
}

function dayName(key) {
  const n = between(dayKey(), key);
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : show(key, { weekday: "long", day: "numeric", month: n > 6 ? "long" : undefined });
}

/* Something that lasts a few days only counts as "next" on its first day */
const startsOn = (i, day) => !lasts(i) || i.date === day;
const label = (i, day) => (lasts(i) ? `Day ${between(i.date, day) + 1}` : i.start || "All day");

/* What goes in the big box */
function findNext(today, items) {
  const now = nowMins();
  const timed = items.filter((i) => i.start);
  const on = timed.find((i) => mins(i.start) <= now && end(i) > now);
  if (on) return { item: on, day: today, label: `Now, until ${on.end || "about " + String(Math.floor(end(on) / 60) % 24).padStart(2, "0") + ":" + String(end(on) % 60).padStart(2, "0")}` };
  const later = timed.find((i) => mins(i.start) > now);
  if (later) return { item: later, day: today, label: `Next, ${inTime(mins(later.start) - now)}` };
  for (let n = 1; n <= 60; n++) {
    const day = shift(today, n), item = itemsOn(day).find((i) => startsOn(i, day));
    if (item) return { item, day, label: `Next, ${n === 1 ? "tomorrow" : dayName(day)}` };
  }
  return null;
}

export const row = (i, day, past, first = label(i, day)) => `<button class="row${past ? " past" : ""}" ${open(i, day)}>
  <span class="when">${esc(first)}</span><i class="dot" ${paint(i)}></i>
  <span><strong>${esc(i.title)}</strong>${where(i) || past ? `<small>${[past ? "Finished" : "", esc(where(i))].filter(Boolean).join(", ")}</small>` : ""}</span></button>`;

function tripStrip(today) {
  const t = S.trips.filter((x) => x.end >= today).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!t) return "";
  const n = between(today, t.start);
  const big = n > 1 ? `<b>${n} days</b> to go` : n === 1 ? "<b>Tomorrow</b>" : `<b>Day ${1 - n}</b> of ${between(t.start, t.end) + 1}`;
  return `<a class="trip-strip" href="#trip/${esc(t.id)}">${photo(t)}<span><strong>${big}</strong><small>${esc(t.title)}, ${range(t.start, t.end)}</small></span></a>`;
}

export function renderToday(initial) {
  const today = dayKey(), items = itemsOn(today), next = findNext(today, items);
  const rest = items.filter((i) => !(next?.day === today && next.item.id === i.id && next.item.kind === i.kind));
  const soon = [];
  for (let n = 1; n <= 7 && soon.length < 4; n++) {
    const day = shift(today, n);
    eventsOn(day).filter((e) => startsOn(e, day)).forEach((e) => { if (soon.length < 4 && !(next?.day === day && next.item.id === e.id)) soon.push([{ ...e, kind: "event" }, day]); });
  }
  const now = nowMins(), pinned = pinnedGoals();
  return `<header class="head"><h1>${show(today, { weekday: "long", day: "numeric", month: "short" })}</h1>
      <a class="avatar" href="#profile" aria-label="Profile and settings">${esc(initial)}</a></header>
    ${next ? `<button class="next" ${open(next.item, next.day)}><small>${esc(next.label)}</small><strong>${esc(next.item.title)}</strong>
      <span><span>${next.item.start ? esc(next.item.start) + (next.item.end ? ` to ${esc(next.item.end)}` : "") : "All day"}</span><span>${esc(next.item.location)}</span></span></button>`
      : `<button class="next" data-act="newEvent"><small>${esc(greeting())}</small><strong>Nothing planned yet</strong><span>Add your first event</span></button>`}
    ${rest.length ? `<section aria-label="The rest of today">${rest.map((i) => row(i, today, i.start && end(i) <= now)).join("")}</section>`
      : !next || next.day === today ? "" : `<p class="soft">Nothing ${items.length ? "else " : ""}on today.</p>`}
    ${pinned.length ? `<section><h2>Working on</h2>${pinned.map(goalRow).join("")}</section>` : ""}
    ${tripStrip(today)}
    ${soon.length ? `<section><h2>Coming up</h2>${soon.map(([e, day]) => row(e, day, false, between(today, day) === 1 ? "Tmrw" : show(day, { weekday: "short", day: "numeric" }))).join("")}</section>` : ""}`;
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
