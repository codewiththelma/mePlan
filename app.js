/*******************************************************
 *  MEPLAN: opens screens and passes taps to them
 *  Each screen lives in its own file and draws itself
 *  from the data in data.js.
 *******************************************************/
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { auth } from "./firebase.js";
import { watch } from "./data.js";
import { editEvent, fitDays, moveMonth, openDay, renderPlanner } from "./planner.js";
import { editSchedule, editSlot, openSchedules, renderTimetable, setDay, today as timetableToday } from "./timetable.js";
import { addSteps, bringGoals, countGoal, editGoal, editStep, moveYear, renderGoal, renderGoals, tickGoal, tickStep } from "./goals.js";
import { editNotes, editTo, editTrip, fallback, renderTrip, renderTrips, tickTo } from "./trips.js";
import { changePassword, deleteAccount, loadProfile, logout, name, renderProfile, setTheme } from "./profile.js";
import { renderToday } from "./today.js";

const main = document.getElementById("screen"), plus = document.getElementById("plus");
let drawn = "";

/* screen: [draw it, which tab is lit, what + adds, what + is called] */
const SCREENS = {
  today: [() => renderToday(name().charAt(0).toUpperCase()), "today", "newEvent", "Add event"],
  planner: [renderPlanner, "planner", "newEvent", "Add event"],
  timetable: [renderTimetable, "planner", "newSlot", "Add to timetable"],
  goals: [renderGoals, "goals", "newGoal", "Add goal"],
  goal: [renderGoal, "goals", "newGoal", "Add goal"],
  trips: [renderTrips, "trips", "newTrip", "Add trip"],
  trip: [renderTrip, "trips", "newTrip", "Add trip"],
  profile: [renderProfile, "today", "newEvent", "Add event"],
};
const route = () => {
  const [screen, id] = location.hash.slice(1).split("/");
  return SCREENS[screen] ? [screen, id && decodeURIComponent(id)] : ["today"];
};

function draw() {
  const [screen, id] = route(), [render, tab, act, label] = SCREENS[screen];
  const html = render(id);
  const moved = main.dataset.screen !== screen + (id || "");
  if (!moved && html === drawn) return; // nothing changed, so leave scrolling and focus alone
  const focus = !moved && document.activeElement?.closest?.("#screen [data-act]");
  const again = focus && Object.entries(focus.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${CSS.escape(v)}"]`).join("");
  drawn = html;
  main.innerHTML = html;
  main.dataset.screen = screen + (id || "");
  main.className = `screen s-${screen}`;
  if (screen === "planner") fitDays(main);
  if (again) main.querySelector(again)?.focus({ preventScroll: true });
  plus.dataset.act = act;
  plus.setAttribute("aria-label", label);
  document.querySelectorAll(".tabs a").forEach((a) => (a.hash === `#${tab}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (moved) scrollTo(0, 0);
}
const redraw = () => { drawn = ""; draw(); };

const ACTIONS = {
  newEvent: (d) => editEvent(null, d.day), editEvent: (d) => editEvent(d.id, d.day), openDay: (d) => openDay(d.day),
  month: (d) => { moveMonth(Number(d.n)); draw(); },
  newSlot: () => editSlot(), editSlot: (d) => editSlot(d.id), newSchedule: () => editSchedule(), schedules: openSchedules,
  ttDay: (d) => { setDay(d.d); draw(); },
  newGoal: () => editGoal(), editGoal: (d) => editGoal(d.id), tickGoal: (d) => tickGoal(d.id), bringGoals,
  countGoal: (d) => countGoal(d.id, Number(d.n)), addSteps: (d) => addSteps(d.id), editStep: (d) => editStep(d.id, d.step), tickStep: (d) => tickStep(d.id, d.step),
  year: (d) => { moveYear(Number(d.n)); draw(); },
  newTrip: () => editTrip(), editTrip: (d) => editTrip(d.id), editNotes: (d) => editNotes(d.id),
  addTo: (d) => editTo(d.list, null, d.id), editTo: (d) => editTo(d.list, d.id), tickTo: (d) => tickTo(d.list, d.id),
  theme: (d) => { setTheme(d.theme); draw(); }, password: changePassword, logout, deleteAccount,
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) ACTIONS[b.dataset.act]?.(b.dataset);
});
document.addEventListener("error", (e) => { if (e.target.matches?.("[data-photo]")) fallback(e.target); }, true);
document.addEventListener("redraw", draw);

addEventListener("hashchange", () => {
  document.querySelectorAll("dialog").forEach((d) => d.close());
  if (location.hash === "#timetable") timetableToday();
  draw();
});
addEventListener("resize", () => { if (route()[0] === "planner") redraw(); });
// "In 40 minutes" needs to keep moving, and the day changes overnight
const tick = () => { if (!document.hidden && auth.currentUser) draw(); };
setInterval(tick, 30000);
document.addEventListener("visibilitychange", tick);

let started = false;
onAuthStateChanged(auth, (user) => {
  if (!user) { if (!started) location.replace("login.html"); return; }
  if (started) return;
  started = true;
  document.body.classList.add("ready");
  draw();
  watch(draw);
  loadProfile(draw);
  document.fonts?.ready.then(() => { if (route()[0] === "planner") redraw(); });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.warn);
