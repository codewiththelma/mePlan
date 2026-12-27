/* GOALS: the yearly checklist, in groups, with progress */
import { S, add, change, find, loaded, remove, save } from "./data.js";
import { chips, confirmSheet, deleteButton, empty, esc, field, icon, sheet, toast } from "./ui.js";

let year = new Date().getFullYear();
export const moveYear = (n) => { year += n; };
const GROUPS = ["General", "Personal", "Health", "Fitness", "College", "Career", "Finance", "Spirituality", "Lifestyle", "Travel"];
const group = (g) => (g.category || "General").trim() || "General";
export const goalsOf = (y) => S.goals.filter((g) => Number(g.year) === y);

export const pinnedGoals = () => goalsOf(new Date().getFullYear()).filter((g) => g.pinned && !g.completed);

/* A goal can have its own list, like the 12 dates inside "12 solo dates". It's saved in the goal as steps. */
const stepsOf = (g) => g.steps || [];
const stepsDone = (g) => stepsOf(g).filter((x) => x.done).length;
const countOf = (g) => Math.min(g.count || 0, g.target || 0);
const countBar = (g) => `<span class="count-bar"><i style="width:${(countOf(g) / g.target) * 100}%"></i></span>`;

export function goalRow(g) {
  const n = g.target > 1, plus = n && !g.completed, id = esc(g.id), title = esc(g.title);
  // With a list, + opens it so you can tick the one you did
  const tick = plus && stepsOf(g).some((x) => !x.done)
    ? `<a class="tick more-one" href="#goal/${id}" aria-label="Choose what you did for ${title}"><i>${icon("plus", 14)}</i></a>`
    : `<button class="tick${plus ? " more-one" : ""}" data-act="tickGoal" data-id="${id}" ${plus ? `aria-label="Add one to ${title}"` : `aria-pressed="${!!g.completed}" aria-label="${title}, done"`}><i>${icon(plus ? "plus" : "tick", 14)}</i></button>`;
  const total = n ? `${countOf(g)} of ${g.target}` : stepsOf(g).length ? `${stepsDone(g)} of ${stepsOf(g).length}` : "";
  return `<div class="goal${g.completed ? " done" : ""}">${tick}
    <a class="grow" href="#goal/${id}"><span>${title}${n ? countBar(g) : ""}</span>${total ? `<small>${total}</small>` : ""}</a></div>`;
}

/* The page inside a goal: its count and its list */
export function renderGoal(id) {
  const g = find("goals", id), back = `<a class="square" href="#goals" aria-label="Back to goals">${icon("left")}</a>`;
  if (!g) return loaded.has("goals") ? `<header class="head">${back}</header>${empty("That goal isn't here any more", "It may have been deleted.")}` : "";
  const n = g.target > 1, steps = stepsOf(g), i = esc(id);
  const step = (by, name, off) => `<button class="square" data-act="countGoal" data-id="${i}" data-n="${by}" aria-label="${name}"${off ? " disabled" : ""}>${icon(by > 0 ? "plus" : "minus")}</button>`;
  const list = [...steps].sort((a, b) => !!a.done - !!b.done);
  return `<header class="head">${back}<button class="square wide" data-act="editGoal" data-id="${i}">Edit</button></header>
    <header><h1>${esc(g.title)}</h1><p class="soft">${esc(group(g))}, ${esc(g.year)}</p></header>
    ${n ? `<section aria-label="Progress"><div class="line"><p class="done"><strong>${countOf(g)} of ${g.target}</strong> done</p><span class="btns">${step(-1, "Take one off", !countOf(g))}${step(1, "Add one", countOf(g) >= g.target)}</span></div>${countBar(g)}</section>`
      : `<button class="${g.completed ? "plain" : "primary"}" data-act="tickGoal" data-id="${i}">${g.completed ? "Mark as not done" : "Mark goal as done"}</button>`}
    <section><div class="line"><h2>List</h2><button class="link" data-act="addSteps" data-id="${i}">Add to list</button></div>
      ${list.map((x) => `<div class="goal${x.done ? " done" : ""}"><button class="tick" data-act="tickStep" data-id="${i}" data-step="${esc(x.id)}" aria-pressed="${!!x.done}" aria-label="${esc(x.text)}, done"><i>${icon("tick", 14)}</i></button>
        <button class="grow" data-act="editStep" data-id="${i}" data-step="${esc(x.id)}"><span>${esc(x.text)}</span></button></div>`).join("")
        || `<p class="soft">${n ? "Write down the ones you want to do. Ticking one adds to the count." : "Break this goal into smaller things to tick off."}</p>`}</section>`;
}

const setCount = (g, to) => {
  const count = Math.max(0, Math.min(g.target, to)), completed = count >= g.target;
  if (completed && !g.completed) toast("Done. Nice one!");
  return { count, completed };
};
export function countGoal(id, by) {
  const g = find("goals", id);
  if (g) change("goals", id, setCount(g, countOf(g) + by));
}
/* Ticking something on the list moves the count too */
export function tickStep(id, stepId) {
  const g = find("goals", id), x = g && stepsOf(g).find((y) => y.id === stepId);
  if (!x) return;
  const steps = stepsOf(g).map((y) => (y === x ? { ...y, done: !y.done } : y));
  const count = Math.max(countOf(g) + (x.done ? -1 : 1), stepsDone({ steps }));
  change("goals", id, { steps, ...(g.target > 1 ? setCount(g, count) : {}) });
}
export function addSteps(id) {
  if (!find("goals", id)) return;
  sheet({
    title: "Add to list",
    save: "Add",
    body: `<label class="field">What do you want to do?<textarea name="text" rows="5" data-first></textarea></label><p class="hint">To add a few at once, put each on its own line.</p>`,
    onSubmit: (v) => {
      const lines = v.text.split("\n").map((t) => t.trim().slice(0, 160)).filter(Boolean), g = find("goals", id);
      if (!lines.length) return "Write something first.";
      if (!g) return "That goal was deleted.";
      const stamp = Date.now().toString(36);
      change("goals", id, { steps: [...stepsOf(g), ...lines.map((text, i) => ({ id: `${stamp}-${i}`, text, done: false }))] });
    },
  });
}
export function editStep(id, stepId) {
  const steps = () => stepsOf(find("goals", id) || {}), x = steps().find((y) => y.id === stepId);
  if (!x) return;
  sheet({
    title: "Change",
    save: "Save",
    body: `${field("What is it?", "text", x.text, 'maxlength="160"')}${deleteButton("Delete")}`,
    onSubmit: (v) => {
      if (!v.text) return "Write something first.";
      change("goals", id, { steps: steps().map((y) => (y.id === stepId ? { ...y, text: v.text } : y)) });
    },
    onClick: (what, b, close) => { change("goals", id, { steps: steps().filter((y) => y.id !== stepId) }); close(); toast("Deleted"); },
  });
}

export const goalBar = (goals, done) => (goals.length <= 12
    ? `<div class="bar parts" aria-hidden="true">${goals.map((_, i) => `<i${i < done ? ' class="on"' : ""}></i>`).join("")}</div>`
    : `<div class="bar" aria-hidden="true"><i class="on" style="width:${(done / goals.length) * 100}%"></i></div>`);

export function renderGoals() {
  const goals = goalsOf(year), done = goals.filter((g) => g.completed).length;
  const names = [...new Set(goals.map(group))].sort((a, b) => a.localeCompare(b));
  const left = goalsOf(year - 1).filter((g) => !g.completed);
  const bring = left.length ? `<button class="plain" data-act="bringGoals">Bring over ${left.length} unfinished from ${year - 1}</button>` : "";
  const head = `<header class="head"><h1>${year} goals</h1><span class="btns"><button class="square" data-act="year" data-n="-1" aria-label="Previous year">${icon("left")}</button><button class="square" data-act="year" data-n="1" aria-label="Next year">${icon("right")}</button></span></header>`;
  if (!goals.length) return head + (loaded.has("goals") ? empty(`No goals for ${year} yet`, "Add the things you want to have done by the end of the year.", "newGoal", "Add a goal") + bring : "");
  return `${head}<section aria-label="Progress"><p class="done"><strong>${done} of ${goals.length}</strong> done</p>${goalBar(goals, done)}</section>
    ${names.map((n) => {
      const list = goals.filter((g) => group(g) === n).sort((a, b) => !!a.completed - !!b.completed);
      return `<section><div class="line"><h2>${esc(n)}</h2><span class="soft">${list.filter((g) => g.completed).length} of ${list.length}</span></div>
        ${list.map(goalRow).join("")}</section>`;
    }).join("")}`;
}

/* Goals with a number go up by one. Taking the tick off a finished one goes back by one. */
export function tickGoal(id) {
  const g = find("goals", id);
  if (!g) return;
  const count = g.target > 1 ? Math.max(0, Math.min(g.target, (g.count || 0) + (g.completed ? -1 : 1))) : 0;
  const completed = g.target > 1 ? count >= g.target : !g.completed;
  change("goals", id, g.target > 1 ? { count, completed } : { completed });
  if (completed) toast("Done. Nice one!");
}

export function bringGoals() {
  const left = goalsOf(year - 1).filter((g) => !g.completed);
  left.forEach((g) => add("goals", { title: g.title, category: group(g), color: g.color || "", year, completed: false, target: g.target || 0, count: 0, pinned: !!g.pinned, steps: stepsOf(g).filter((x) => !x.done) }));
  toast(`Copied ${left.length} from ${year - 1}`);
}

export function editGoal(id) {
  const g = id ? find("goals", id) : { category: "General" };
  if (!g) return;
  const names = [...new Set([...S.goals.map(group), ...GROUPS])];
  sheet({
    title: id ? "Change goal" : `New goal for ${year}`,
    save: "Save goal",
    body: `${field("Goal", "title", g.title, `maxlength="160" ${id ? "" : "data-first"}`)}
      ${chips("Group", "category", names.map((n) => [n, n]), group(g))}
      ${field("Or make a new group", "other", "", 'maxlength="40"')}
      <div class="two">${field("How many? (optional)", "target", g.target > 1 ? g.target : "", 'type="number" inputmode="numeric" min="2" max="100000" placeholder="12"')}${field("Done so far", "count", g.count || "", 'type="number" inputmode="numeric" min="0" placeholder="0"')}</div>
      <p class="hint">For goals you count, like reading 12 books. Tap a goal to give it a list.</p>
      <label class="switch"><input type="checkbox" name="pinned"${g.pinned ? " checked" : ""}><span>Show on Today<small>For the ones you're working on now</small></span></label>
      ${id ? deleteButton("Delete goal") : ""}`,
    onSubmit: (v) => {
      if (!v.title) return "Write your goal first.";
      const target = Math.round(Number(v.target)) || 0, count = Math.max(0, Math.round(Number(v.count)) || 0);
      if (v.target && target < 2) return "Use a number of 2 or more, or leave it empty.";
      // A list that was there first already counts
      const least = target && id && !(g.target > 1) ? stepsDone(g) : 0;
      const data = { title: v.title, category: v.other || v.category || "General", pinned: v.pinned === "on", target, count: target ? Math.min(Math.max(count, least), target) : 0 };
      // Counting goals finish themselves. The others keep their tick.
      if (target) data.completed = count >= target;
      else if (!id || g.target > 1) data.completed = false;
      save("goals", id, id ? data : { ...data, color: "", year });
      toast(id ? "Goal changed" : "Goal added");
    },
    onClick: async (what, b, close) => {
      if (!await confirmSheet({ title: `Delete “${g.title}”?`, options: [["yes", "Delete"]] })) return;
      remove("goals", id); close(); location.hash = "goals"; toast("Deleted");
    },
  });
}
