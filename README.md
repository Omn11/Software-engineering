# Personal Manager

Sprints 1 and 2 of the Personal Manager application. Plain HTML, CSS and
JavaScript. No framework, no package manager, no build step.

Everything is stored in the browser on the device. There is no server, no
account and no network request anywhere in the codebase.

## Running it

Double-click `index.html`. That is the whole process.

It also works from a local server if you prefer one:

```
python3 -m http.server 8000
```

then open `http://localhost:8000`.

Data is kept in `localStorage`, so it survives a refresh but is specific to
one browser on one machine. To wipe it and see the first run experience
again, open the browser console and run `App.state.reset()`.

The Settings screen includes light/dark themes and accent colors. It also
lets users grant notification permission; with the Reminders module enabled,
open tasks with due dates trigger alerts the day before and on the due date.
The app must remain open for these browser-only alerts; notifications are not
scheduled in the background when the page is closed.

## Why this stack

The team needs to be able to add a person and have them productive the same
week. A framework would mean they have to learn the framework before they can
read a single screen. Here the only things to learn are the DOM and one helper
function, both of which transfer to any job they take afterwards.

The trade-off is real and worth naming: there is no component model, no type
checking and no reactivity. We handle that with a strict convention, described
below, rather than with tooling.

## Reading the code in the order it loads

| File | What it holds |
|---|---|
| `js/core.js` | Date helpers, localStorage read and write, and the application state. One function per user story. |
| `js/ui.js` | `el()` for building DOM nodes, plus the shared pieces: buttons, fields, the form sheet. |
| `js/views.js` | One function per screen. Each returns a DOM node. |
| `js/app.js` | Which screen is showing, the bottom navigation, and the redraw on state change. |
| `css/styles.css` | All visual tokens in the `:root` block at the top. |

## The one convention that matters

**State changes go through `App.state`, never directly.**

Every function in `App.state` saves to localStorage and then notifies
listeners, which triggers a full redraw of the current screen. If you mutate
`App.state.get()` directly, the screen will not update and the change will not
survive a refresh.

Redrawing the whole screen on every change sounds wasteful. At this data size
it is imperceptible, and it removes an entire category of bug where the screen
and the data disagree. If the app ever grows past a few hundred items, this is
the first thing to revisit.

## Adding a feature

1. Find the user story in `BACKLOG_MAP.md`.
2. Add a function to `App.state` in `core.js` with the story ID in a comment
   above it.
3. Read it in the relevant view function in `views.js`.
4. Add a case to `smoke.js` so the behaviour is checked.

That is the whole loop. There is nothing else to register or wire up.

## Testing

`smoke.js` boots the app in a headless DOM and walks every story. Run it with:

```
npm install jsdom
node smoke.js
```

It is not a unit test suite. It is a single pass that proves every story still
works, which is what we actually needed after the Sprint 2 rework.

## Scope

26 stories across two sprints, 66 points, half the 132 point backlog. See
`BACKLOG_MAP.md` for what is in and what is not. Screens carry a short dashed
note where a later sprint picks up, so the running app does not imply more is
finished than actually is.
