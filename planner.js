/* PLANNER: the month grid, a day's list, and adding or changing events */
import { arrayUnion } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { CATS, catColour, change, eventsOn, find, itemsOn, lasts, paint, remove, save, tripsOn } from "./data.js";
import { dayKey, daysInMonth, fromKey, mins, shift, show, weekday } from "./dates.js";
import { chips, confirmSheet, deleteButton, esc, field, icon, sheet, toast } from "./ui.js";
import { row } from "./today.js";

const now = new Date();
let y = now.getFullYear(), m = now.getMonth();
export function moveMonth(n) {
  if (n === 0) { const d = new Date(); y = d.getFullYear(); m = d.getMonth(); return; }
  const d = new Date(y, m + n, 1); y = d.getFullYear(); m = d.getMonth();
}
export const seg = (on) => `<nav class="seg" aria-label="Planner view">${[["planner", "Month"], ["timetable", "Timetable"]]
  .map(([id, label]) => `<a href="#${id}"${id === on ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;

export function renderPlanner() {
  const today = dayKey(), first = `${y}-${String(m + 1).padStart(2, "0")}-01`, count = daysInMonth(y, m);
  const lead = weekday(first), rows = Math.ceil((lead + count) / 7);
  const cells = [];
  for (let i = 0; i < rows * 7; i++) {
    const n = i - lead + 1;
    if (n < 1 || n > count) { cells.push(`<div class="cell"></div>`); continue; }
    const key = shift(first, n - 1), trips = tripsOn(key), events = eventsOn(key);
    const bands = trips.map((t) => {
      const starts = t.start === key, ends = t.end === key;
      return `<span class="band${starts ? " starts" : ""}${ends ? " ends" : ""}">${starts || n === 1 || i % 7 === 0 ? esc(t.title) : "&nbsp;"}</span>`;
    });
    const names = events.map((e) => {
      if (!lasts(e)) return `<span class="ev" ${paint(e)}>${esc(e.title)}</span>`;
      const starts = e.date === key, ends = e.endDate === key;
      return `<span class="band ev-band${starts ? " starts" : ""}${ends ? " ends" : ""}" ${paint(e)}>${starts || n === 1 || i % 7 === 0 ? esc(e.title) : "&nbsp;"}</span>`;
    });
    const label = [show(key, { day: "numeric", month: "long" }) + (key === today ? " (today)" : ""), ...trips.map((t) => t.title), ...events.map((e) => e.title)].join(", ");
    cells.push(`<button class="cell${key === today ? " today" : ""}${trips.length + events.length > 2 ? " busy" : ""}" data-act="openDay" data-day="${key}" aria-label="${esc(label)}">
      <b>${n}</b>${bands.join("")}${names.join("")}</button>`);
  }
  const d = new Date(), here = d.getFullYear() === y && d.getMonth() === m;
  const name = new Date(y, m, 1).toLocaleDateString("en-GB", { month: "long" });
  return `<header class="head"><h1>${name}${y === d.getFullYear() ? "" : ` <span class="soft">${y}</span>`}</h1><span class="btns">
      ${here ? "" : `<button class="square wide" data-act="month" data-n="0">Today</button>`}
      <button class="square" data-act="month" data-n="-1" aria-label="Previous month">${icon("left")}</button>
      <button class="square" data-act="month" data-n="1" aria-label="Next month">${icon("right")}</button></span></header>
    ${seg("planner")}
    <section class="month" style="--rows:${rows}" aria-label="${name} ${y}">
      <div class="week" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<span>${x}</span>`).join("")}</div>
      <div class="cells">${cells.join("")}</div></section>`;
}

/* If a day is too full to show everything, end it with "+2" */
export function fitDays(root) {
  root.querySelectorAll(".cell").forEach((c) => {
    const labels = [...c.querySelectorAll(".ev, .ev-band")];
    if (c.scrollHeight <= c.clientHeight + 1 || !labels.length) return;
    const more = document.createElement("span");
    more.className = "more";
    c.append(more);
    let hidden = 0;
    while (labels.length && c.scrollHeight > c.clientHeight + 1) { labels.pop().remove(); more.textContent = `+${++hidden} more`; }
  });
}

export function openDay(key) {
  const trips = tripsOn(key), items = itemsOn(key);
  const s = sheet({
    title: show(key, { weekday: "long", day: "numeric", month: "long" }),
    body: `<div class="day-list">${trips.map((t) => `<a class="row" href="#trip/${esc(t.id)}" data-close><span class="when">Trip</span><i class="dot trip"></i><span><strong>${esc(t.title)}</strong></span></a>`).join("")}
      ${items.map((i) => row(i, key, false)).join("")}</div>
      ${trips.length || items.length ? "" : `<p class="soft">Nothing on this day.</p>`}
      <button type="button" class="primary" data-act="newEvent" data-day="${key}">Add event</button>`,
  });
  // Rows and the button open another sheet, so put this one away first
  s.el.addEventListener("click", (e) => { if (e.target.closest("[data-act]")) s.close(); });
}

export function editEvent(id, day) {
  const e = id ? find("events", id) : { date: day || dayKey(), cat: "personal", repeat: "" };
  if (!e) return;
  const old = !CATS[e.cat];
  sheet({
    title: id ? "Change event" : "New event",
    save: "Save event",
    body: `${field("What", "title", e.title, `maxlength="120" ${id ? "" : "data-first"}`)}
      <div class="two">${field(e.repeat ? "First day" : "Day", "date", e.date, 'type="date"')}${field("Last day (optional)", "endDate", e.endDate, 'type="date"')}</div>
      <div class="two">${field("From", "start", e.start, 'type="time"')}${field("To (optional)", "end", e.end, 'type="time"')}</div>
      <p class="hint">Leave the times empty if it's all day. Only use the last day if it goes on for a few days.</p>
      ${field("Where (optional)", "location", e.location, 'maxlength="120"')}
      ${chips("Colour", "cat", [...(old ? [["", "As it is", paint(e)]] : []), ...Object.entries(CATS).map(([k, l]) => [k, l, `data-cat="${k}"`])], old ? "" : e.cat)}
      ${chips("Repeat", "repeat", [["", "Never"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]], e.repeat || "")}
      <label class="switch"><input type="checkbox" name="countdown"${e.countdown ? " checked" : ""}><span>Count down to this<small>Shows the days left on Today</small></span></label>
      ${id && e.repeat ? `<p class="hint">Saving changes every one of these, not just one day.</p>` : ""}
      ${id ? deleteButton("Delete event") : ""}`,
    onSubmit: (v) => {
      if (!v.title) return "Give it a name first.";
      if (!v.date) return "Pick a day.";
      if (v.endDate === v.date) v.endDate = "";
      if (v.endDate && v.endDate < v.date) return "The last day needs to be after the first.";
      if (v.endDate && v.repeat) return "Something that lasts a few days can't repeat too.";
      if (v.endDate && (v.start || v.end)) return "Leave the times empty if it lasts a few days.";
      if (v.end && !v.start) return "Add a start time too.";
      if (v.end && mins(v.end) <= mins(v.start)) return "The end needs to be after the start.";
      const data = { title: v.title, date: v.date, endDate: v.endDate, start: v.start, end: v.end, location: v.location, repeat: v.repeat, countdown: v.countdown === "on" };
      if (v.cat) Object.assign(data, { cat: v.cat, color: catColour(v.cat) });
      // A new pattern starts fresh, without the days that were skipped before
      if (id && (v.repeat !== (e.repeat || "") || v.date !== e.date)) Object.assign(data, { skip: [], until: "" });
      save("events", id, data);
      toast(id ? "Event changed" : "Event added");
    },
    onClick: async (what, b, close) => {
      const repeats = e.repeat && day;
      const pick = await confirmSheet(repeats
        ? { title: `Delete “${e.title}”?`, text: "It repeats, so choose which ones.", options: [["one", `Just ${show(day, { day: "numeric", month: "long" })}`], ...(day > e.date ? [["later", "This one and all later ones"]] : []), ["all", "All of them"]] }
        : { title: `Delete “${e.title}”?`, options: [["all", e.repeat ? "Delete all of them" : "Delete"]] });
      if (!pick) return;
      if (pick === "one") change("events", id, { skip: arrayUnion(day) });
      else if (pick === "later") change("events", id, { until: shift(day, -1) });
      else remove("events", id);
      close();
      toast("Deleted");
    },
  });
}
