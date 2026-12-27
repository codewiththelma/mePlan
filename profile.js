/* PROFILE: light or black, password, logging out, deleting the account */
import {
  EmailAuthProvider, deleteUser, reauthenticateWithCredential, signOut, updatePassword,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  clearIndexedDbPersistence, collection, deleteDoc, doc, getDoc, getDocs, setDoc, terminate, waitForPendingWrites,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { confirmSheet, esc, field, icon, sheet, toast } from "./ui.js";

let me = {};
export const name = () => me.username || auth.currentUser?.displayName || auth.currentUser?.email || "";

export async function loadProfile(onChange) {
  const user = auth.currentUser;
  try { me = (await getDoc(doc(db, "users", user.uid))).data() || {}; onChange(); } catch (e) { console.warn(e); }
  // Lets you log in with your username next time, without anyone being able to list people's emails
  const username = String(me.username || "").trim().toLowerCase();
  if (!username || !user.email || !navigator.onLine) return;
  try {
    const ref = doc(db, "usernames", username), saved = await getDoc(ref);
    if (!saved.exists() || (saved.data().uid === user.uid && saved.data().email !== user.email)) await setDoc(ref, { uid: user.uid, email: user.email });
  } catch (e) { console.warn("Username login isn't ready:", e.code); }
}

export function renderProfile() {
  const theme = document.documentElement.dataset.theme;
  return `<header class="head"><h1>You</h1><a class="square" href="#today" aria-label="Close">${icon("close")}</a></header>
    <section><p class="who"><strong>${esc(name())}</strong><small>${esc(auth.currentUser.email)}</small></p></section>
    <section><h2>Look</h2><div class="seg">${[["light", "Light"], ["dark", "Black"]].map(([id, l]) => `<button data-act="theme" data-theme="${id}" aria-pressed="${id === theme}">${l}</button>`).join("")}</div></section>
    <section class="stack"><button class="plain" data-act="password">Change password</button><button class="plain" data-act="logout">Log out</button>
      <button class="danger-link" data-act="deleteAccount">Delete my account</button></section>`;
}

export function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("meplan-theme", t); } catch { /* private mode */ }
  document.querySelector('meta[name="theme-color"]').content = t === "dark" ? "#000000" : "#fdf8f5";
}

const prove = (password) => reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, password));
const why = (e) => {
  console.error(e);
  if (["auth/wrong-password", "auth/invalid-credential"].includes(e.code)) return "That isn't your current password.";
  if (e.code === "auth/too-many-requests") return "Too many tries. Wait a few minutes.";
  if (e.code === "auth/network-request-failed") return "You need internet for this.";
  if (e.code === "auth/weak-password") return "Use at least 6 characters.";
  return "That didn't work. Try again.";
};

export function changePassword() {
  sheet({
    title: "Change password",
    save: "Change password",
    body: `${field("Current password", "currentPassword", "", 'type="password" autocomplete="current-password"')}${field("New password", "newPassword", "", 'type="password" autocomplete="new-password"', "At least 6 characters")}`,
    onSubmit: async (v) => {
      if (v.newPassword.length < 6) return "Use at least 6 characters.";
      try { await prove(v.currentPassword); await updatePassword(auth.currentUser, v.newPassword); toast("Password changed"); } catch (e) { return why(e); }
    },
  });
}

async function leave(page) {
  await signOut(auth).catch(() => {});
  // Take this person's plans off the device
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch (e) { console.warn(e); }
  location.replace(page);
}

export async function logout() {
  if (!await confirmSheet({ title: "Log out?", options: [["yes", "Log out"]] })) return;
  const sent = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise((r) => setTimeout(() => r(false), 4000))]);
  if (!sent) return toast("Some changes haven't been sent yet. Get online, then log out.", true);
  leave("login.html");
}

const EVERYTHING = ["monthlyEvents", "schedules", "scheduleEvents", "yearlyChecklist", "trips", "tripPlaces", "tripFood", "monthlyTodos", "habits", "contents", "savingsGoals", "savingsTransactions"];
export function deleteAccount() {
  sheet({
    title: "Delete your account?",
    save: "Delete everything",
    body: `<p class="soft">This deletes your login and all your events, timetables, goals and trips. It can't be undone.</p>${field("Your password", "currentPassword", "", 'type="password" autocomplete="current-password"')}`,
    onSubmit: async (v) => {
      const user = auth.currentUser;
      try {
        await prove(v.currentPassword);
        for (const c of EVERYTHING) await Promise.all((await getDocs(collection(db, "users", user.uid, c))).docs.map((d) => deleteDoc(d.ref)));
        if (me.username) await deleteDoc(doc(db, "usernames", me.username.toLowerCase())).catch(() => {});
        await deleteDoc(doc(db, "users", user.uid));
        await deleteUser(user);
      } catch (e) { return why(e); }
      leave("signup.html");
    },
  });
}
