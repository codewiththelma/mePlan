/*******************************************************
 *  YOUR DATA: everything lives under users/{uid}
 *  Names on the left are used in the app, names on the
 *  right are the collections in Firebase (unchanged).
 *******************************************************/
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { toast } from "./ui.js";
import { DAY_IDS, happensOn, mins, weekday } from "./dates.js";

const COLLECTIONS = {
  events: "monthlyEvents", schedules: "schedules", slots: "scheduleEvents",
  goals: "yearlyChecklist", trips: "trips", places: "tripPlaces", food: "tripFood",
};
export const S = { events: [], schedules: [], slots: [], goals: [], trips: [], places: [], food: [] };
export const loaded = new Set();

const ref = (name) => collection(db, "users", auth.currentUser.uid, COLLECTIONS[name]);
const when = (x) => x.createdAt?.seconds ?? Infinity;

export function watch(onChange) {
  Object.keys(COLLECTIONS).forEach((name) => onSnapshot(ref(name), (snap) => {
    S[name] = snap.docs.map((d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id })).sort((a, b) => when(a) - when(b));
    loaded.add(name);
    onChange(name);
  }, (e) => { console.error(e); loaded.add(name); onChange(name); toast("Couldn't load everything. Check your connection.", true); }));
}

/* These don't wait for the internet. The screen updates straight away,
   and Firebase sends the change when there's signal. */
const failed = (e) => { console.error(e); toast("That didn't save. Try again.", true); };
export const add = (name, data) => { addDoc(ref(name), { ...data, createdAt: serverTimestamp() }).catch(failed); };
export const change = (name, id, data) => { updateDoc(doc(ref(name), id), data).catch(failed); };
export const remove = (name, id) => { deleteDoc(doc(ref(name), id)).catch(failed); };
export const save = (name, id, data) => (id ? change(name, id, data) : add(name, data));
export const find = (name, id) => S[name].find((x) => x.id === id);

/* Events on a day: all-day first, then in time order */
const byTime = (a, b) => (a.start ? mins(a.start) : -1) - (b.start ? mins(b.start) : -1);
export const lasts = (e) => !!(e.endDate && !e.repeat && e.endDate > e.date);
// Ones that last a few days come first, so their bars line up across the month
export const eventsOn = (key) => S.events.filter((e) => happensOn(e, key))
  .sort((a, b) => lasts(b) - lasts(a) || (lasts(a) ? a.date.localeCompare(b.date) : byTime(a, b)));
export const tripsOn = (key) => S.trips.filter((t) => t.start <= key && t.end >= key);
/* Is a timetable running on this day? Says why if it isn't. No dates means it always is. */
export function offReason(t, key) {
  if (t.start && key < t.start) return "before";
  if (t.end && key > t.end) return "after";
  return (t.breaks || []).some((b) => key >= b.from && key <= b.to) ? "break" : "";
}
export const classesOn = (key) => {
  const on = new Set(S.schedules.filter((s) => s.onToday !== false && !offReason(s, key)).map((s) => s.id));
  return S.slots.filter((s) => on.has(s.scheduleId) && s.day === DAY_IDS[weekday(key)]).sort(byTime);
};
/* Classes and events together */
export const itemsOn = (key) => [
  ...eventsOn(key).map((e) => ({ ...e, kind: "event" })),
  ...classesOn(key).map((c) => ({ ...c, kind: "class" })),
].sort(byTime);

/* Colours. Older events only have a colour, newer ones have a named one. */
export const CATS = { college: "College", work: "Work", social: "Social", personal: "Personal" };
const CAT_COLOUR = { college: "#2563c9", work: "#c79a00", social: "#e026c8", personal: "#12805c" };
export const catColour = (cat) => CAT_COLOUR[cat];
export const SLOT_COLOURS = { Blue: "#2563c9", Gold: "#c79a00", Pink: "#e026c8", Green: "#12805c", Purple: "#7b4fd0", Orange: "#e0661a", Teal: "#1391a5" };
const okColour = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#8a8a8a");
/* Goes inside a tag: sets the --c that the styles use */
export const paint = (x) => (CATS[x.cat] ? `data-cat="${x.cat}"` : `style="--c:${okColour(x.color)}"`);
