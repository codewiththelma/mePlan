/* Small pieces every screen uses */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const PATHS = {
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", close: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", minus: "M5 12h14", tick: "M5 12.5l4.5 4.5L19 7.5",
  pencil: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19z",
};
export const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${PATHS[name]}"/></svg>`;

let timer;
export function toast(text, bad = false) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.toggle("bad", bad);
  t.classList.add("on");
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove("on"), bad ? 4000 : 1800);
}

/* A panel that slides up from the bottom.
   onSubmit gets the form's values. Return a message to show it as an error. */
export function sheet({ title, body, save, onSubmit, onClick }) {
  const d = document.createElement("dialog");
  d.className = "sheet";
  d.setAttribute("aria-label", title);
  d.innerHTML = `<form novalidate>
    <header class="head"><h2>${esc(title)}</h2><button type="button" class="square" data-close aria-label="Close">${icon("close")}</button></header>
    <div class="sheet-body">${body}</div>
    ${save ? `<p class="err" role="alert"></p><button class="primary">${esc(save)}</button>` : ""}
  </form>`;
  document.body.append(d);
  const close = () => d.close();
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => {
    if (e.target === d || e.target.closest("[data-close]")) return close();
    const b = e.target.closest("[data-do]");
    if (b) onClick?.(b.dataset.do, b, close);
  });
  const form = d.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    const button = form.querySelector(".primary");
    button.disabled = true;
    const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === "string" && !/password/i.test(k) ? v.trim() : v]));
    const problem = await onSubmit(values, form);
    button.disabled = false;
    if (problem) form.querySelector(".err").textContent = problem;
    else close();
  });
  d.showModal();
  d.querySelector("[data-first]")?.focus();
  return { el: d, close };
}

export function confirmSheet({ title, text = "", options }) {
  return new Promise((done) => {
    const s = sheet({
      title,
      body: `${text ? `<p class="soft">${esc(text)}</p>` : ""}${options.map(([id, label]) => `<button type="button" class="danger" data-do="${id}">${esc(label)}</button>`).join("")}<button type="button" class="plain" data-close>Keep it</button>`,
      onClick: (id, b, close) => { done(id); close(); },
    });
    s.el.addEventListener("close", () => done(null));
  });
}

/* Form pieces */
export const field = (label, name, value = "", attrs = "", hint = "") =>
  `<label class="field">${esc(label)}<input name="${name}" value="${esc(value)}" autocomplete="off" ${attrs}>${hint ? `<small>${esc(hint)}</small>` : ""}</label>`;
export const chips = (label, name, options, current) =>
  `<fieldset class="chips"><legend>${esc(label)}</legend>${options.map(([value, text, extra = ""]) =>
    `<label><input type="radio" name="${name}" value="${esc(value)}"${value === current ? " checked" : ""}><span>${extra ? `<i class="dot" ${extra}></i>` : ""}${esc(text)}</span></label>`).join("")}</fieldset>`;
export const deleteButton = (text) => `<button type="button" class="danger-link" data-do="delete">${esc(text)}</button>`;
export const empty = (title, text, action, label) =>
  `<div class="empty"><h2>${esc(title)}</h2><p>${esc(text)}</p>${action ? `<button class="primary" data-act="${action}">${esc(label)}</button>` : ""}</div>`;
