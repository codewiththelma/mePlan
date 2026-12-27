import { createUserWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";

const form = document.getElementById("signup"), err = form.querySelector(".err");
const WHY = {
  "auth/email-already-in-use": "That email already has an account. Log in instead.",
  "auth/invalid-email": "Check your email address.",
  "auth/weak-password": "Use at least 6 characters for the password.",
  "auth/network-request-failed": "No internet. Try again when you're back online.",
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = form.username.value.trim().toLowerCase(), email = form.email.value.trim().toLowerCase(), password = form.password.value;
  const say = (text) => { err.textContent = text; };
  say("");
  if (!/^[a-z0-9]{3,30}$/.test(username)) return say("Usernames need 3 or more letters or numbers, with no spaces.");
  if (!email.includes("@")) return say(WHY["auth/invalid-email"]);
  if (password.length < 6) return say(WHY["auth/weak-password"]);
  if (password !== form.again.value) return say("The two passwords don't match.");
  const button = form.querySelector(".primary");
  button.disabled = true;
  try {
    if ((await getDoc(doc(db, "usernames", username))).exists()) return say("That username is taken.");
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: username });
    await setDoc(doc(db, "users", user.uid), { uid: user.uid, username, email, createdOn: new Date().toISOString() });
    await setDoc(doc(db, "usernames", username), { uid: user.uid, email });
    location.replace("index.html");
  } catch (e) {
    console.error(e);
    say(WHY[e.code] || "That didn't work. Try again.");
  } finally { button.disabled = false; }
});
