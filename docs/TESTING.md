# Testing

Two kinds of test run against every build: a functional test of every user
story, and an offline test in a real browser with the network switched off.

```
npm install                          # once, installs jsdom for the functional test
pip install playwright               # once, for the offline test
python3 -m playwright install chromium

python3 build.py
node tests/smoke.js                  # every story, every sprint build
python3 tests/offline_test.py        # offline behaviour of dist/sprint-5
python3 tests/offline_test.py dist/sprint-3
```

## Functional test

`tests/smoke.js` opens each of the five sprint builds and checks two things:
that every story delivered by that sprint works, and that every story from a
later sprint is genuinely absent. **265 checks, all passing.**

## Offline test

### Why we tested it

The Personal Manager keeps everything on the user's device and never talks
to a server. So in principle it should not need the internet at all. Sprint 3
set out to prove that, rather than assume it.

### How it is tested

`tests/offline_test.py` drives a real Chromium browser and switches its
networking off, which is the same as turning the wifi off. It records every
network request the page makes, so a hidden dependency on the internet would
show up in the report.

| Test | Situation |
|---|---|
| T1 | The app is opened from a file on the device with no network at all. Tasks, habits, money and notes are used, and every screen is opened. |
| T2 | The app is loaded from a web address, then the wifi drops while it is being used. |
| T3 | The app is loaded from a web address, the wifi drops, and the page is reloaded. |
| T4 | Information entered offline is checked again after reconnecting. |
| T5 | A reminder falls due while offline. |
| T6 | Every request made while offline is recorded. There should be none. |
| T7 | The app tells the user it is offline (Sprint 5 build only). |

### What Sprint 3 found

Nine of ten checks passed on the first run. The one failure was T3:

```
FAIL T3  page can be reloaded while offline  (Page.reload: net::ERR_INTERNET_DISCONNECTED)
```

Opened from a file, the app works with no connection, because every file is
already on the device. Opened from a web address, such as GitHub Pages, it
also keeps working when the wifi drops, because nothing it does needs a
server. But **reloading** the page sends the browser back to the web address
for `index.html`, and with no connection the browser shows its own "no
internet" page instead of the app. The user's data was safe the whole time;
they simply could not reach it until the connection came back.

The raw result is in `tests/results/first-run-before-fix.json`.

### The method that fixed it (Sprint 4, US51)

The app already had no reason to need the internet. The only thing missing
was a copy of its own files on the device for the browser to fall back on.

A **service worker** (`src/sw.js`) is a small script a browser keeps for a
site. On the first visit it saves every file the app needs into a cache on
the device. After that, whenever the browser asks for one of those files, the
service worker answers from the cache first, so the network is never needed.

```
first visit, online        browser  →  sw.js  →  saves every file in the cache
any later visit            browser  →  sw.js  →  answers from the cache
reload with no internet    browser  →  sw.js  →  answers from the cache, app opens
```

Three details make it dependable:

1. **Every file is listed.** `build.py` writes the complete file list into
   `sw.js`, so nothing is fetched for the first time while offline.
2. **Updates replace the old copy.** `build.py` also writes a version made
   from the contents of every file. Change any file and the version changes,
   so the next online visit installs the new copy and deletes the old one.
3. **The data is never touched.** The service worker only handles the app's
   own files. Tasks, habits, money and notes stay in the browser's local
   storage as before.

A web app manifest (`src/manifest.webmanifest`) and icons were added at the
same time, so the app can be added to a phone's home screen and opened like
any other app, with or without a connection.

A service worker cannot run from a file opened on disk, but it does not need
to: in that case every file is already local, which is what T1 shows.

### Results after the fix

| Build | Service worker | T3 offline reload | Result |
|---|---|---|---|
| Sprint 3 | No | Fails | 9 of 10 |
| Sprint 4 | Yes (US51) | Passes | 11 of 11 |
| Sprint 5 | Yes, plus the offline indicator (US52) | Passes | 12 of 12 |

Running the same test against the Sprint 3 and Sprint 4 builds side by side
is how we confirmed that the service worker, and nothing else, fixed T3.
The results are in `tests/results/`.

### Testing it yourself with the wifi off

1. Open the hosted copy of the app once while online, then reload it once.
   In Settings, under "Where your data lives", it should say *Saved for
   offline use*.
2. Turn the wifi off. In the Sprint 5 build an **Offline** label appears at
   the top of the screen.
3. Add a task, tick a habit, record an expense and write a note. Everything
   saves as normal.
4. Reload the page. The app opens, and everything entered is still there.
5. Close the browser completely, reopen it, and go back to the web address.
   The app still opens.
6. Turn the wifi back on. A message confirms the app is back online. There
   is nothing to sync, because nothing ever left the device.

To try the same thing on a computer without touching the wifi, open the
browser's developer tools, go to the Network panel, and choose **Offline**.

## What offline cannot change

* **Reminders only fire while the app is open.** This is true online and
  offline: with no server, a reminder cannot reach a closed app. A reminder
  missed while the app was closed shows as late the next time it opens.
* **Each browser on each device has its own data.** Export data and Import
  data in Settings move information between devices.
