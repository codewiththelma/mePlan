/* GOALS: the yearly checklist, in groups, with progress */
import { S, add, change, find, loaded, remove, save } from "./data.js";
import { chips, confirmSheet, deleteButton, empty, esc, field, icon, sheet, toast } from "./ui.js";

let year = new Date().getFullYear();
export const moveYear = (n) => { year += n; };
const GROUPS = ["General", "Personal", "Health", "Fitness", "College", "Career", "Finance", "Spirituality", "Lifestyle", "Travel"];
const group = (g) => (g.category || "General").trim() || "General";
export const goalsOf = (y) => S.goals.filter((g) => Number(g.year) === y);

export const pinnedGoals = () => goalsOf(new Date().getFullYear()).filter((g) => g.pinned && !g.completed);

export function goalRow(g) {
  const n = g.target > 1, count = Math.min(g.count || 0, g.target || 0), plus = n && !g.completed;
  return `<div class="goal${g.completed ? " done" : ""}"><button class="tick${plus ? " more-one" : ""}" data-act="tickGoal" data-id="${esc(g.id)}" ${plus ? `aria-label="Add one to ${esc(g.title)}"` : `aria-pressed="${!!g.completed}" aria-label="${esc(g.title)}, done"`}><i>${icon(plus ? "plus" : "tick", 14)}</i></button>
    <button class="grow" data-act="editGoal" data-id="${esc(g.id)}"><span>${esc(g.title)}${n ? `<span class="count-bar"><i style="width:${(count / g.target) * 100}%"></i></span>` : ""}</span>${n ? `<small>${count} of ${g.target}</small>` : ""}</button></div>`;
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
  left.forEach((g) => add("goals", { title: g.title, category: group(g), color: g.color || "", year, completed: false, target: g.target || 0, count: 0, pinned: !!g.pinned }));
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
      <p class="hint">For goals you count, like reading 12 books.</p>
      <label class="switch"><input type="checkbox" name="pinned"${g.pinned ? " checked" : ""}><span>Show on Today<small>For the ones you're working on now</small></span></label>
      ${id ? deleteButton("Delete goal") : ""}`,
    onSubmit: (v) => {
      if (!v.title) return "Write your goal first.";
      const target = Math.round(Number(v.target)) || 0, count = Math.max(0, Math.round(Number(v.count)) || 0);
      if (v.target && target < 2) return "Use a number of 2 or more, or leave it empty.";
      const data = { title: v.title, category: v.other || v.category || "General", pinned: v.pinned === "on", target, count: target ? Math.min(count, target) : 0 };
      // Counting goals finish themselves. The others keep their tick.
      if (target) data.completed = count >= target;
      else if (!id || g.target > 1) data.completed = false;
      save("goals", id, id ? data : { ...data, color: "", year });
      toast(id ? "Goal changed" : "Goal added");
    },
    onClick: async (what, b, close) => {
      if (!await confirmSheet({ title: `Delete “${g.title}”?`, options: [["yes", "Delete"]] })) return;
      remove("goals", id); close(); toast("Deleted");
    },
  });
}
