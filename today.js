/* TODAY: the week ahead, what's next, the rest of today, countdowns, goals and what's coming up.
   If nothing's coming up, the red box shows your goals instead. */
import { S, eventsOn, itemsOn, lasts, offReason, paint, tripsOn } from "./data.js";
import { between, dayKey, happensOn, mins, nowMins, range, shift, show } from "./dates.js";
import { esc } from "./ui.js";
import { photo } from "./trips.js";
import { goalBar, goalRow, goalsOf, pinnedGoals } from "./goals.js";

const SOON = 14; // how far ahead the red box looks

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
  for (let n = 1; n <= SOON; n++) {
    const day = shift(today, n), item = itemsOn(day).find((i) => startsOn(i, day));
    if (item) return { item, day, label: `${items.length ? "Next up" : "Free today. Next up"}, ${n === 1 ? "tomorrow" : dayName(day)}` };
  }
  return null;
}

export const row = (i, day, past, first = label(i, day)) => `<button class="row${past ? " past" : ""}" ${open(i, day)}>
  <span class="when">${esc(first)}</span><i class="dot" ${paint(i)}></i>
  <span><strong>${esc(i.title)}</strong>${where(i) || past ? `<small>${[past ? "Finished" : "", esc(where(i))].filter(Boolean).join(", ")}</small>` : ""}</span></button>`;

function weekStrip(today) {
  return `<nav class="week-strip" aria-label="The next 7 days">${Array.from({ length: 7 }, (_, n) => {
    const day = shift(today, n), items = itemsOn(day), trips = tripsOn(day), total = items.length + trips.length;
    const dots = [...trips.map(() => `<i class="dot trip"></i>`), ...new Set(items.map((i) => `<i class="dot" ${paint(i)}></i>`))].slice(0, 3);
    return `<button data-act="openDay" data-day="${day}"${n ? "" : ' class="on"'} aria-label="${show(day, { weekday: "long", day: "numeric", month: "long" })}, ${total ? `${total} thing${total === 1 ? "" : "s"} on` : "nothing on"}">
      <small>${show(day, { weekday: "short" })}</small><b>${Number(day.slice(8))}</b><span>${dots.join("")}</span></button>`;
  }).join("")}</nav>`;
}

/* Trips, timetables that are about to start (or come back from a break), and events you chose */
function countdowns(today) {
  const out = [];
  S.trips.filter((t) => t.start && t.end >= today).forEach((t) => {
    const n = between(today, t.start);
    out.push({ n, trip: t, link: `href="#trip/${esc(t.id)}"`, big: n > 0 ? n : `Day ${1 - n}`, unit: n > 0 ? (n === 1 ? "day" : "days") : "", text: n > 0 ? `until ${t.title}` : `of ${between(t.start, t.end) + 1}, ${t.title}` });
  });
  S.schedules.filter((s) => s.onToday !== false).forEach((s) => {
    const why = offReason(s, today);
    if (why !== "before" && why !== "break") return;
    let day = why === "before" ? s.start : today;
    while (offReason(s, day) === "break") day = shift(day, 1);
    if (offReason(s, day)) return; // the break runs to the end of the timetable
    const n = between(today, day);
    out.push({ n, link: `href="#timetable"`, big: n, unit: n === 1 ? "day" : "days", text: `until ${s.title} ${why === "before" ? "starts" : "is back"}` });
  });
  S.events.filter((e) => e.countdown).forEach((e) => {
    for (let n = 1; n <= (e.repeat ? 366 : 1); n++) {
      const day = e.repeat ? shift(today, n) : e.date, left = between(today, day);
      if (left < 1 || !happensOn(e, day)) continue;
      out.push({ n: left, link: `data-act="editEvent" data-id="${esc(e.id)}" data-day="${day}"`, big: left, unit: left === 1 ? "day" : "days", text: `until ${e.title}` });
      break;
    }
  });
  return out.sort((a, b) => a.n - b.n).slice(0, 4);
}

function countdownHtml(today) {
  const list = countdowns(today);
  if (!list.length) return "";
  if (list.length === 1 && list[0].trip) {
    const [{ trip: t, big, unit, n }] = list;
    return `<a class="trip-strip" href="#trip/${esc(t.id)}">${photo(t)}<span><strong><b>${big} ${unit}</b> ${n > 0 ? "to go" : `of ${between(t.start, t.end) + 1}`}</strong><small>${esc(t.title)}, ${range(t.start, t.end)}</small></span></a>`;
  }
  return `<section class="counts" aria-label="Countdowns">${list.map((c) => {
    const tag = c.link.startsWith("href") ? "a" : "button";
    return `<${tag} class="tile" ${c.link}><strong>${c.big}${c.unit ? ` <span>${c.unit}</span>` : ""}</strong><small>${esc(c.text)}</small></${tag}>`;
  }).join("")}</section>`;
}

/* The red box when nothing's coming up */
function quietBox(items) {
  const year = new Date().getFullYear(), goals = goalsOf(year), done = goals.filter((g) => g.completed).length;
  if (!goals.length) return `<button class="next" data-act="newEvent"><small>${esc(greeting())}</small><strong>Nothing planned yet</strong><span>Add your first event</span></button>`;
  const left = between(dayKey(), `${year}-12-31`);
  return `<a class="next" href="#goals"><small>${items.length ? "Nothing else coming up" : "Free today"}, ${left ? `${left} day${left === 1 ? "" : "s"} left in ${year}` : `last day of ${year}`}</small>
    <strong>${done === goals.length ? `All ${done} goals done` : `${done} of ${goals.length} goal${goals.length === 1 ? "" : "s"} done`}</strong>${goalBar(goals, done)}</a>`;
}

export function renderToday(initial) {
  const today = dayKey(), items = itemsOn(today), next = findNext(today, items);
  const rest = items.filter((i) => !(next?.day === today && next.item.id === i.id && next.item.kind === i.kind));
  const soon = []; // each event once, even if it repeats
  for (let n = 1; n <= 60 && soon.length < 3; n++) {
    const day = shift(today, n);
    eventsOn(day).filter((e) => startsOn(e, day)).forEach((e) => { if (soon.length < 3 && next?.item.id !== e.id && !soon.some(([x]) => x.id === e.id)) soon.push([{ ...e, kind: "event" }, day]); });
  }
  const now = nowMins(), pinned = pinnedGoals();
  const when = (day) => { const n = between(today, day); return n === 1 ? "Tmrw" : show(day, n < 7 ? { weekday: "short", day: "numeric" } : undefined); };
  return `<header class="head"><h1>${show(today, { weekday: "long", day: "numeric", month: "short" })}</h1>
      <a class="avatar" href="#profile" aria-label="Profile and settings">${esc(initial)}</a></header>
    ${weekStrip(today)}
    ${next ? `<button class="next" ${open(next.item, next.day)}><small>${esc(next.label)}</small><strong>${esc(next.item.title)}</strong>
      <span><span>${next.item.start ? esc(next.item.start) + (next.item.end ? ` to ${esc(next.item.end)}` : "") : "All day"}</span><span>${esc(next.item.location)}</span></span></button>` : quietBox(items)}
    ${rest.length ? `<section aria-label="The rest of today">${rest.map((i) => row(i, today, i.start && end(i) <= now)).join("")}</section>` : ""}
    ${countdownHtml(today)}
    ${pinned.length ? `<section><h2>Working on</h2>${pinned.map(goalRow).join("")}</section>` : ""}
    ${soon.length ? `<section><h2>Coming up</h2>${soon.map(([e, day]) => row(e, day, false, when(day))).join("")}</section>` : ""}`;
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
