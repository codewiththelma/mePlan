# mePlan

Your days, timetable, goals and trips in one place. Made for phones, works offline, light or black.

**Open it:** https://codewiththelma.github.io/mePlan/

## Put it on your phone
- **iPhone (Safari):** Share, then Add to Home Screen.
- **Android (Chrome):** the three dots, then Install app.

## What's in it
- **Today:** the week ahead, what's next, countdowns, goals you're working on and what's coming up.
- **Planner:** the month with every event on it. Events can have times, repeat, or last a few days.
- **Timetable:** classes or shifts that happen every week, between the dates you set, with time off.
- **Goals:** your yearly checklist in groups. Goals can count up, each one can have its own list, and pinned ones show on Today.
- **Trips:** countdown, places and notes.

## The files
| File | What it does |
|---|---|
| `app.js` | Opens screens and passes taps to them |
| `today.js` `planner.js` `timetable.js` `goals.js` `trips.js` `profile.js` | One screen each |
| `data.js` | Reads and saves to Firebase, and the event colours |
| `dates.js` `ui.js` | Dates and repeats, pop-up forms and buttons |
| `firebase.js` | Firebase setup. These keys are public on purpose |
| `firestore.rules` | Keeps everyone's plans private. Paste into Firebase, Firestore, Rules |
| `sw.js` | Makes it open offline. Add new files to its list |

No build step. To run it, open the folder with Live Server.
