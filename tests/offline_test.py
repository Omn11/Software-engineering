#!/usr/bin/env python3
"""
offline_test.py

Tests how the Personal Manager behaves with no internet connection, in a real
Chromium browser with networking switched off. This is the automated version
of turning wifi off on a laptop or phone.

    python3 tests/offline_test.py                 test dist/sprint-5
    python3 tests/offline_test.py dist/sprint-3   test another build

Scenarios
  T1  Opened from a file on the device, with no network at all.
  T2  Loaded from a web host, then the wifi drops while it is in use.
  T3  Loaded from a web host, wifi drops, then the page is reloaded.
  T4  Information entered offline is still there after reconnecting.
  T5  A reminder falls due while offline.
  T6  Zero network requests are made after the first load.
  T7  The app says it is offline (Sprint 5 builds, US52).

Every request the page makes is recorded. A request made while offline is
listed in the report, because it would be a hidden dependency on a server.
"""
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else "dist/sprint-5")
PORT = 8765

results = []


def record(test, name, ok, detail=""):
    results.append({"test": test, "check": name, "pass": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + test + "  " + name + (("  (" + detail + ")") if detail else ""))


def serve():
    """A local web server standing in for Netlify or GitHub Pages."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=BUILD, **k)

        def log_message(self, *a):
            pass

    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), Quiet)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


USE_THE_APP = r"""
() => {
  const S = App.state, D = App.dates;
  if (!S.get().setupComplete) {
    S.setModules({tasks:true,habits:true,budget:true,expenses:true,notes:true,reminders:true});
  }
  const t = S.addTask({title: "Offline task", priority: "high", dueDate: D.today()});
  S.setTaskComplete(t, true);
  S.addHabit("Offline habit", "daily");
  S.toggleHabitDay(S.get().habits.slice(-1)[0].id, D.today());
  if (!S.get().budget) S.setBudget(300, "weekly");
  S.addExpense({amount: 12.5, description: "Offline expense", category: "food"});
  S.addNote({title: "Offline note", body: "Written with the wifi off."});
  return {
    tasks: S.get().tasks.length, habits: S.get().habits.length,
    expenses: S.get().expenses.length, notes: S.get().notes.length,
    online: navigator.onLine
  };
}
"""

SCREENS = ["dashboard", "tasks", "habits", "money", "notes"]


def visit_every_screen(page):
    for s in SCREENS:
        page.evaluate("(s) => App.app.go(s)", s)
    return page.evaluate("() => document.querySelector('.bar-title') && document.querySelector('.bar-title').textContent")


def main():
    httpd = serve()
    url = "http://127.0.0.1:%d/index.html" % PORT
    file_url = "file://" + os.path.join(BUILD, "index.html")

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ------------------------------------------------------------ T1
        ctx = browser.new_context(offline=True)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        requests = []
        page.on("request", lambda r: requests.append(r.url))
        page.goto(file_url)
        page.wait_for_timeout(300)
        loaded = page.evaluate("() => !!window.App && !!document.querySelector('#app').children.length")
        record("T1", "app opens from a file with no network", loaded)
        counts = page.evaluate(USE_THE_APP)
        record("T1", "tasks, habits, money and notes all work offline",
               counts["tasks"] >= 1 and counts["habits"] >= 1 and counts["expenses"] >= 1 and counts["notes"] >= 1,
               json.dumps(counts))
        visit_every_screen(page)
        record("T1", "every screen renders offline", not errors, "; ".join(errors))
        external = [r for r in requests if not r.startswith("file://")]
        record("T1", "no request leaves the device", not external, ", ".join(external))
        ctx.close()

        # ------------------------------------------------------------ T2
        ctx = browser.new_context()
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_timeout(300)
        # From Sprint 4 (US51) the app installs a service worker. Give it the
        # chance to finish saving its files, as a real first visit would.
        has_sw = page.evaluate("() => App.has('US51') && 'serviceWorker' in navigator")
        if has_sw:
            page.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
            page.reload()
            page.wait_for_timeout(300)
        first_load = []
        page.on("request", lambda r: first_load.append(r.url))
        ctx.set_offline(True)
        counts = page.evaluate(USE_THE_APP)
        record("T2", "browser reports offline", counts["online"] is False)
        visit_every_screen(page)
        record("T2", "app keeps working after wifi drops mid-use",
               counts["notes"] >= 1 and not errors, "; ".join(errors))
        record("T6", "no requests made while in use offline", not first_load, ", ".join(first_load))

        # ------------------------------------------------------------ T5
        page.evaluate("""() => {
          const S = App.state, D = App.dates;
          const id = S.addTask({title: "Reminder test", dueDate: D.today()});
          const past = new Date(Date.now() - 60000);
          const pad = n => String(n).padStart(2, "0");
          const at = past.getFullYear() + "-" + pad(past.getMonth()+1) + "-" + pad(past.getDate()) +
                     "T" + pad(past.getHours()) + ":" + pad(past.getMinutes());
          S.setReminder(id, at);
          if (App.reminders && App.reminders.check) App.reminders.check();
        }""")
        page.wait_for_timeout(500)
        fired = page.evaluate("""() => {
          const t = App.state.get().tasks.find(x => x.title === "Reminder test");
          return !!(t && t.reminder && t.reminder.firedAt);
        }""")
        record("T5", "a due reminder is delivered while offline", fired)

        # ------------------------------------------------------------ T7
        if page.evaluate("() => App.has('US52')"):
            page.evaluate("() => App.app.go('dashboard')")
            pill = page.evaluate("() => { const p = document.querySelector('.conn-pill'); return p ? p.textContent : ''; }")
            record("T7", "the app shows that it is offline", "Offline" in pill, pill)

        # ------------------------------------------------------------ T3
        reload_ok = True
        reload_detail = ""
        try:
            page.reload(timeout=8000)
            page.wait_for_timeout(500)
            reload_ok = page.evaluate("() => !!window.App && !!document.querySelector('#app').children.length")
            if reload_ok:
                still = page.evaluate("() => App.state.get().notes.some(n => n.title === 'Offline note')")
                record("T3", "data is all there after an offline reload", still)
        except Exception as e:
            reload_ok = False
            reload_detail = str(e).split("\n")[0][:120]
        record("T3", "page can be reloaded while offline", reload_ok, reload_detail)

        # ------------------------------------------------------------ T4
        ctx.set_offline(False)
        page.goto(url)
        page.wait_for_timeout(300)
        kept = page.evaluate("""() => {
          const d = App.state.get();
          return {
            task: d.tasks.some(t => t.title === "Offline task"),
            note: d.notes.some(n => n.title === "Offline note"),
            expense: d.expenses.some(e => e.description === "Offline expense")
          };
        }""")
        record("T4", "information entered offline is still there online",
               all(kept.values()), json.dumps(kept))
        ctx.close()

        browser.close()
    httpd.shutdown()

    passed = sum(r["pass"] for r in results)
    print("\n%d passed, %d failed" % (passed, len(results) - passed))
    os.makedirs(os.path.join(ROOT, "tests", "results"), exist_ok=True)
    out = os.path.join(ROOT, "tests", "results", os.path.basename(BUILD.rstrip("/")) + ".json")
    with open(out, "w") as fh:
        json.dump({"build": os.path.relpath(BUILD, ROOT), "results": results}, fh, indent=1)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
