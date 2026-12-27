import {
  browserLocalPersistence, onAuthStateChanged, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { field, sheet, toast } from "./ui.js";

const form = document.getElementById("login"), err = form.querySelector(".err");
const WHY = {
  "auth/too-many-requests": "Too many tries. Wait a few minutes, or reset your password.",
  "auth/network-request-failed": "No internet. Try again when you're back online.",
};

async function emailFor(username) {
  try { const d = await getDoc(doc(db, "usernames", username)); return d.exists() ? d.data().email : null; } catch (e) { console.warn(e); return null; }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  err.textContent = "";
  const who = form.who.value.trim().toLowerCase(), password = form.password.value, button = form.querySelector(".primary");
  if (!who || !password) { err.textContent = "Fill in both boxes."; return; }
  button.disabled = true;
  try {
    const email = who.includes("@") ? who : await emailFor(who);
    if (!email) { err.textContent = "Can't find that username. Log in with your email this time, and your username will work after that."; return; }
    await setPersistence(auth, browserLocalPersistence);
    await signInWithEmailAndPassword(auth, email, password);
    location.replace("index.html");
  } catch (e) {
    console.warn(e);
    err.textContent = WHY[e.code] || "That email, username or password isn't right.";
  } finally { button.disabled = false; }
});

document.getElementById("forgot").onclick = () => sheet({
  title: "Reset your password",
  save: "Send link",
  body: field("Your email", "email", form.who.value.includes("@") ? form.who.value.trim() : "", 'type="email" autocomplete="email" data-first'),
  onSubmit: async (v) => {
    if (!v.email.includes("@")) return "Type your email address.";
    try { await sendPasswordResetEmail(auth, v.email); } catch (e) {
      if (e.code !== "auth/user-not-found") return WHY[e.code] || "That didn't work. Check the email address.";
    }
    toast("If that email has an account, a link is on its way");
  },
});

onAuthStateChanged(auth, (user) => { if (user) location.replace("index.html"); });
