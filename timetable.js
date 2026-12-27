/* TIMETABLE: the same week over and over (college, work...) */
import { S, SLOT_COLOURS, add, change, find, offReason, paint, remove, save } from "./data.js";
import { DAYS, DAY_IDS, dayKey, mins, nowMins, range, show, weekday } from "./dates.js";
import { chips, confirmSheet, deleteButton, empty, esc, field, icon, sheet, toast } from "./ui.js";
import { seg } from "./planner.js";

const HOUR = 58; // px on screen
const KEY = "meplan-timetable";
let day = DAY_IDS[weekday(dayKey())];
export const setDay = (d) => { day = d; };
export const today = () => { day = DAY_IDS[weekday(dayKey())]; };

const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const store = (id) => { try { localStorage.setItem(KEY, id); } catch { /* private mode */ } };
const current = () => find("schedules", stored()) || S.schedules.find((s) => s.onToday !== false && !offReason(s, dayKey())) || S.schedules.find((s) => s.onToday !== false) || S.schedules[0];
const slotsOf = (id, d) => S.slots.filter((s) => s.scheduleId === id && (!d || s.day === d));

/* "Starts 25 January", "On a break until..." */
function status(t) {
  const today = dayKey(), why = offReason(t, today), long = { day: "numeric", month: "long" };
  if (why === "before") return `Starts ${show(t.start, long)}`;
  if (why === "after") return `Finished ${show(t.end, long)}`;
  if (why === "break") return `On a break until ${show(t.breaks.filter((b) => today >= b.from && today <= b.to).map((b) => b.to).sort().pop(), long)}`;
  return "";
}

/* Slots that overlap sit side by side */
function columns(slots) {
  const out = [];
  let group = [], until = -1;
  const flush = () => { const n = Math.max(0, ...group.map((g) => g.col)) + 1; group.forEach((g) => { g.of = n; out.push(g); }); group = []; };
  slots.forEach((s) => {
    const a = mins(s.start), b = mins(s.end);
    if (a >= until) flush();
    const taken = group.filter((g) => g.b > a).map((g) => g.col);
    let col = 0; while (taken.includes(col)) col++;
    group.push({ s, a, b, col });
    until = Math.max(until, b);
  });
  flush();
  return out;
}

export function renderTimetable() {
  const t = current();
  if (!t) return `<header class="head"><h1>Timetable</h1></header>${seg("timetable")}${empty("No timetable yet", "Add your classes or shifts once, and they'll show on Today every week.", "newSchedule", "Make a timetable")}`;
  const all = slotsOf(t.id), slots = slotsOf(t.id, day).filter((s) => s.start && s.end).sort((a, b) => mins(a.start) - mins(b.start));
  // Same hours for every day, so the page doesn't jump about
  const from = Math.floor(Math.min(9 * 60, ...all.map((s) => mins(s.start) || 540)) / 60);
  const to = Math.ceil(Math.max(17 * 60, ...all.map((s) => mins(s.end) || 0)) / 60);
  const top = (min) => ((min - from * 60) / 60) * HOUR;
  const now = nowMins(), showNow = !offReason(t, dayKey()) && day === DAY_IDS[weekday(dayKey())] && now >= from * 60 && now <= to * 60;
  return `<header class="head"><h1>${esc(t.title || "Timetable")}</h1><button class="square wide" data-act="schedules">${S.schedules.length > 1 ? "Switch" : "Edit"}</button></header>
    ${seg("timetable")}
    ${status(t) ? `<p class="note">${status(t)}</p>` : ""}
    <nav class="days" aria-label="Day">${DAY_IDS.map((d, i) => `<button data-act="ttDay" data-d="${d}" aria-pressed="${d === day}" aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</button>`).join("")}</nav>
    <section class="hours" style="height:${(to - from) * HOUR + 22}px" aria-label="${DAYS[DAY_IDS.indexOf(day)]}">
      ${Array.from({ length: to - from + 1 }, (_, i) => `<div class="hour" style="top:${i * HOUR}px"><span>${String(from + i).padStart(2, "0")}:00</span></div>`).join("")}
      <div class="lane">${columns(slots).map(({ s, a, b, col, of }) => `<button class="slot" ${paint(s).replace('style="', `style="top:${top(a) + 1}px;height:${Math.max(top(b) - top(a) - 3, 26)}px;left:${(col / of) * 100}%;width:${100 / of}%;`)} data-act="editSlot" data-id="${esc(s.id)}">
        <strong>${esc(s.title)}</strong><small>${esc(s.start)} to ${esc(s.end)}${s.location ? `, ${esc(s.location)}` : ""}</small>${s.description ? `<small>${esc(s.description)}</small>` : ""}</button>`).join("")}
      ${showNow ? `<div class="now" style="top:${top(now)}px"></div>` : ""}</div>
      ${slots.length ? "" : `<p class="soft none">Nothing on ${DAYS[DAY_IDS.indexOf(day)]}s.</p>`}
    </section>`;
}

export function editSlot(id) {
  const t = current();
  if (!t) return editSchedule();
  const s = id ? find("slots", id) : { day, start: "09:00", end: "10:00", color: SLOT_COLOURS.Blue, scheduleId: t.id };
  if (!s) return;
  const known = Object.values(SLOT_COLOURS).includes(s.color);
  sheet({
    title: id ? "Change class" : `Add to ${t.title}`,
    save: "Save",
    body: `${field("What", "title", s.title, `maxlength="120" ${id ? "" : 'data-first placeholder="Lecture, shift, gym class"'}`)}
      <label class="field">Day<select name="day">${DAY_IDS.map((d, i) => `<option value="${d}"${d === s.day ? " selected" : ""}>${DAYS[i]}</option>`).join("")}</select></label>
      <div class="two">${field("From", "start", s.start, 'type="time"')}${field("To", "end", s.end, 'type="time"')}</div>
      ${field("Where (optional)", "location", s.location, 'maxlength="120"')}
      ${field("Note (optional)", "description", s.description, 'maxlength="300"')}
      ${chips("Colour", "color", [...(known ? [] : [[s.color, "As it is", paint(s)]]), ...Object.entries(SLOT_COLOURS).map(([l, c]) => [c, l, `style="--c:${c}"`])], s.color)}
      ${id ? deleteButton("Delete class") : ""}`,
    onSubmit: (v) => {
      if (!v.title) return "Give it a name first.";
      if (!v.start || !v.end) return "Add a start and end time.";
      if (mins(v.end) <= mins(v.start)) return "The end needs to be after the start.";
      save("slots", id, { ...v, scheduleId: s.scheduleId });
      day = v.day;
      toast(id ? "Changed" : "Added");
    },
    onClick: async (what, b, close) => {
      if (!await confirmSheet({ title: `Delete “${s.title}”?`, text: "It comes off every week.", options: [["yes", "Delete"]] })) return;
      remove("slots", id); close(); toast("Deleted");
    },
  });
}

const breakRow = (b) => `<div class="break">${field("Off from", "from", b.from, 'type="date"')}${field("Until", "to", b.to, 'type="date"')}<button type="button" class="square" data-do="dropBreak" aria-label="Remove this time off">${icon("close")}</button></div>`;

export function editSchedule(id) {
  const t = id ? find("schedules", id) : { title: "" };
  if (!t) return;
  sheet({
    title: id ? "Change timetable" : "New timetable",
    save: "Save timetable",
    body: `${field("Name", "title", t.title, `maxlength="60" ${id ? "" : 'data-first placeholder="College, work"'}`)}
      <div class="two">${field("First day (optional)", "start", t.start, 'type="date"')}${field("Last day (optional)", "end", t.end, 'type="date"')}</div>
      <p class="hint">Classes only show on Today between these dates.</p>
      <div class="breaks">${(t.breaks || []).map(breakRow).join("")}</div>
      <button type="button" class="plain" data-do="addBreak">Add time off</button>
      <label class="switch"><input type="checkbox" name="onToday"${t.onToday === false ? "" : " checked"}><span>Show on Today<small>Turn off to hide it completely</small></span></label>
      ${id ? deleteButton("Delete timetable") : ""}`,
    onSubmit: (v, form) => {
      if (!v.title) return "Give it a name first.";
      if (v.start && v.end && v.end < v.start) return "The last day needs to be after the first.";
      const breaks = [...form.querySelectorAll(".break")].map((b) => ({ from: b.querySelector('[name="from"]').value, to: b.querySelector('[name="to"]').value })).filter((b) => b.from || b.to);
      if (breaks.some((b) => !b.from || !b.to)) return "Time off needs both dates.";
      if (breaks.some((b) => b.to < b.from)) return "Time off needs to end after it starts.";
      const data = { title: v.title, onToday: v.onToday === "on", start: v.start, end: v.end, breaks: breaks.sort((a, b) => a.from.localeCompare(b.from)) };
      if (id) { store(id); change("schedules", id, data); }
      else add("schedules", { ...data, description: "", color: SLOT_COLOURS.Blue });
      toast(id ? "Changed" : "Timetable added. Tap + to add classes.");
    },
    onClick: async (what, b, close) => {
      if (what === "addBreak") return b.previousElementSibling.insertAdjacentHTML("beforeend", breakRow({}));
      if (what === "dropBreak") return b.closest(".break").remove();
      const slots = slotsOf(id);
      if (!await confirmSheet({ title: `Delete “${t.title}”?`, text: slots.length ? `This also deletes the ${slots.length} thing${slots.length === 1 ? "" : "s"} on it. It can't be undone.` : "", options: [["yes", "Delete"]] })) return;
      slots.forEach((s) => remove("slots", s.id));
      remove("schedules", id); close(); toast("Timetable deleted");
    },
  });
}

export function openSchedules() {
  const cur = current();
  sheet({
    title: "Timetables",
    body: `${S.schedules.map((s) => `<div class="pick"><button type="button" data-do="use" data-id="${esc(s.id)}" aria-pressed="${s.id === cur?.id}"><strong>${esc(s.title || "Timetable")}</strong><small>${[s.onToday === false ? "Hidden from Today" : status(s) || (s.start && s.end ? "" : "Shows on Today"), s.start && s.end ? range(s.start, s.end) : ""].filter(Boolean).join(", ")}</small></button>
        <button type="button" class="square wide" data-do="edit" data-id="${esc(s.id)}" aria-label="Edit ${esc(s.title)}">Edit</button></div>`).join("")}
      <button type="button" class="plain" data-do="new">New timetable</button>`,
    onClick: (what, b, close) => {
      close();
      if (what === "use") { store(b.dataset.id); document.dispatchEvent(new Event("redraw")); }
      else editSchedule(b.dataset.id);
    },
  });
}
