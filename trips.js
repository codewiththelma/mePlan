/* TRIPS: the list, and the page inside each one */
import { S, add, change, find, loaded, remove, save } from "./data.js";
import { between, dayKey, range } from "./dates.js";
import { confirmSheet, deleteButton, empty, esc, field, icon, sheet, toast } from "./ui.js";

const DEFAULT = "images/trip.jpg";
const link = (u) => (/^https?:\/\//i.test(u || "") ? u : DEFAULT);
/* If a photo link stops working, app.js swaps in the default one */
export const photo = (t) => `<img src="${esc(link(t.image))}" alt="" data-photo>`;
export const fallback = (img) => { if (!img.src.endsWith(DEFAULT)) img.src = DEFAULT; };

function countdown(t) {
  const today = dayKey(), n = between(today, t.start);
  if (t.end < today) return ["", "Been"];
  if (n > 1) return [n, "days to go"];
  if (n === 1) return ["1", "day to go"];
  return [1 - n, `of ${between(t.start, t.end) + 1} days`];
}

export function renderTrips() {
  const today = dayKey(), sorted = [...S.trips].sort((a, b) => a.start.localeCompare(b.start));
  const next = sorted.filter((t) => t.end >= today), been = sorted.filter((t) => t.end < today).reverse();
  const head = `<header class="head"><h1>Trips</h1></header>`;
  if (!sorted.length) return head + (loaded.has("trips") ? empty("No trips yet", "Add one to count down to it, and keep places and notes together.", "newTrip", "Add a trip") : "");
  const line = (t) => `<a class="trip-row" href="#trip/${esc(t.id)}">${photo(t)}<span><strong>${esc(t.title)}</strong><small>${range(t.start, t.end)}</small></span>${icon("right", 18)}</a>`;
  const [t, ...later] = next, [n, words] = t ? countdown(t) : [];
  return `${head}
    ${t ? `<a class="trip-big" href="#trip/${esc(t.id)}">${photo(t)}<span><span><strong>${esc(t.title)}</strong><small>${range(t.start, t.end)}</small></span><span class="count"><b>${n}</b>${words}</span></span></a>` : `<p class="soft">Nothing booked. Tap + to add your next one.</p>`}
    ${later.length ? `<section><h2>Later</h2>${later.map(line).join("")}</section>` : ""}
    ${been.length ? `<section><h2>Been</h2>${been.map(line).join("")}</section>` : ""}`;
}

export function renderTrip(id) {
  const t = find("trips", id);
  if (!t) return loaded.has("trips") ? `<header class="head"><h1>Trips</h1></header>${empty("That trip isn't here any more", "It may have been deleted.")}<a class="plain" href="#trips">Back to trips</a>` : "";
  const [n, words] = countdown(t);
  // Food used to be its own list. It's kept where it was saved, and shown with the places.
  const all = ["places", "food"].flatMap((name) => S[name].filter((x) => x.tripId === id).map((x) => ({ ...x, name })));
  const list = `<section><div class="line"><h2>Places</h2><button class="link" data-act="addTo" data-list="places" data-id="${esc(id)}">Add place</button></div>
    ${all.map(({ name, ...x }) => `<div class="goal${x.completed ? " done" : ""}"><button class="tick" data-act="tickTo" data-list="${name}" data-id="${esc(x.id)}" aria-pressed="${!!x.completed}" aria-label="${esc(x.text)}, done"><i>${icon("tick", 14)}</i></button>
      <button class="grow" data-act="editTo" data-list="${name}" data-id="${esc(x.id)}"><span>${esc(x.text)}</span></button></div>`).join("") || `<p class="soft">Things to see, do and eat.</p>`}</section>`;
  return `<div class="cover">${photo(t)}<a class="square" href="#trips" aria-label="Back to trips">${icon("left")}</a><button class="square wide" data-act="editTrip" data-id="${esc(id)}">Edit</button></div>
    <header><h1>${esc(t.title)}</h1><p class="soft">${range(t.start, t.end)}${n === "" ? "" : `, ${n} ${words}`}</p></header>
    ${list}
    <section><div class="line"><h2>Notes</h2><button class="link" data-act="editNotes" data-id="${esc(id)}">${t.notes ? "Edit" : "Add notes"}</button></div>${t.notes ? `<p class="notes">${esc(t.notes)}</p>` : `<p class="soft">Nothing yet.</p>`}</section>`;
}

export function editTrip(id) {
  const t = id ? find("trips", id) : {};
  if (!t) return;
  sheet({
    title: id ? "Change trip" : "New trip",
    save: "Save trip",
    body: `${field("Where", "title", t.title, `maxlength="80" ${id ? "" : "data-first"}`)}
      <div class="two">${field("From", "start", t.start, 'type="date"')}${field("To", "end", t.end, 'type="date"')}</div>
      ${field("Photo link (optional)", "image", t.image, 'type="url" inputmode="url" placeholder="https://"', "Paste a link to any picture online")}
      ${id ? deleteButton("Delete trip") : ""}`,
    onSubmit: (v) => {
      if (!v.title) return "Where are you going?";
      if (!v.start || !v.end) return "Add both dates.";
      if (v.end < v.start) return "The end needs to be after the start.";
      if (v.image && link(v.image) === DEFAULT) return "A photo link needs to start with https://";
      save("trips", id, { title: v.title, start: v.start, end: v.end, image: v.image || null });
      toast(id ? "Trip changed" : "Trip added");
    },
    onClick: async (what, b, close) => {
      if (!await confirmSheet({ title: `Delete “${t.title}”?`, text: "Its places and notes go too. It can't be undone.", options: [["yes", "Delete"]] })) return;
      ["places", "food"].forEach((name) => S[name].filter((x) => x.tripId === id).forEach((x) => remove(name, x.id)));
      remove("trips", id); close(); location.hash = "trips"; toast("Trip deleted");
    },
  });
}

export const tickTo = (name, id) => { const x = find(name, id); if (x) change(name, id, { completed: !x.completed }); };
export function editTo(name, id, tripId) {
  const x = id ? find(name, id) : {};
  if (!x) return;
  sheet({
    title: id ? "Change place" : "Add place",
    save: "Save",
    body: `${field("Place", "text", x.text, 'maxlength="160" data-first')}${id ? deleteButton("Delete") : ""}`,
    onSubmit: (v) => {
      if (!v.text) return "Write something first.";
      if (id) change(name, id, { text: v.text }); else add(name, { tripId, text: v.text, completed: false });
    },
    onClick: (what, b, close) => { remove(name, id); close(); toast("Deleted"); },
  });
}

export function editNotes(id) {
  const t = find("trips", id);
  if (!t) return;
  sheet({
    title: "Notes",
    save: "Save notes",
    body: `<label class="field">Notes for ${esc(t.title)}<textarea name="notes" rows="8" data-first>${esc(t.notes)}</textarea></label>`,
    onSubmit: (v) => { change("trips", id, { notes: v.notes }); toast("Saved"); },
  });
}
