/* ===========================================================================
   smoke.js
   Boots every sprint build in a headless browser and checks two things:
   that the stories delivered by that sprint work, and that stories from
   later sprints are genuinely absent.

       npm install jsdom
       python3 build.py
       node tests/smoke.js      all five sprints
       node tests/smoke.js 3    one sprint
   =========================================================================== */

const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const only = process.argv[2] ? Number(process.argv[2]) : null;
let pass = 0, fail = 0;
const failures = [];

function boot(n) {
  const file = path.join(__dirname, "..", "dist", "html", `personal-manager-sprint-${n}.html`);
  const dom = new JSDOM(fs.readFileSync(file, "utf8"), {
    runScripts: "dangerously", url: "http://localhost/", pretendToBeVisual: true
  });
  const w = dom.window;
  w.scrollTo = () => {};
  w.confirm = () => true;          // accept every confirmation dialog
  const errs = [];
  w.addEventListener("error", (e) => errs.push(e.message));
  w.document.dispatchEvent(new w.Event("DOMContentLoaded"));
  return { w, A: w.App, errs,
           q: (s) => w.document.querySelector(s),
           qa: (s) => Array.from(w.document.querySelectorAll(s)),
           // The app container only. The standalone build inlines the script
           // source into <body>, so body text would include the code itself.
           text: () => w.document.getElementById("app").textContent +
                        Array.from(w.document.querySelectorAll(".scrim")).map((e) => e.textContent).join("") };
}

function suite(n) {
  const env = boot(n);
  const { w, A, q, qa, text } = env;
  const ok = (label, cond) => {
    if (cond) pass++; else { fail++; failures.push(`S${n} ${label}`); }
    console.log(`${cond ? "PASS" : "FAIL"}  S${n}  ${label}`);
  };
  const D = A.dates, S = A.state;
  const has = (id) => A.has(id);

  console.log(`\n=== Sprint ${n} ===`);
  ok("config reports this sprint", A.config.sprint === n);
  ok("storage key is per sprint", A.storage.key() === `personal-manager:sprint-${n}`);

  /* ---------------- Sprint 1, always present ---------------- */
  ok("US35 onboarding shown first", !!q(".module-list"));
  q(".pad .btn").click();
  ok("US10 dashboard after setup", /Today/.test(text()));

  const t1 = S.addTask({ title: "Lab report", priority: "high", dueDate: D.shift(-2) });
  const t2 = S.addTask({ title: "Read chapter", priority: "low", dueDate: D.today(), description: "graphs" });
  S.addTask({ title: "Book dentist", priority: "medium" });
  ok("US01 tasks stored", S.get().tasks.length === 3);
  ok("US02 description kept", S.findTask(t2).description === "graphs");
  A.app.go("dashboard");
  ok("US11 important tasks on dashboard", /Lab report/.test(text()));
  S.updateTask(t2, { title: "Read chapter 5" });
  ok("US03 edit", S.findTask(t2).title === "Read chapter 5");
  A.app.openTask(t2);
  ok("US04 detail screen", /Read chapter 5/.test(text()) && /Description/.test(text()));
  S.setTaskComplete(t2, true);
  ok("US07 complete", S.findTask(t2).completed === true);

  S.addHabit("Gym", "threePerWeek");
  const h = S.get().habits[0];
  ok("US14 habit created", !!h);
  S.toggleHabitDay(h.id, D.today());
  ok("US16 habit completion", S.get().habits[0].completions.indexOf(D.today()) !== -1);

  S.setBudget(900, "weekly");
  ok("US19 budget created", S.get().budget.amount === 900);
  S.addExpense({ amount: 62.4, description: "Groceries", category: "food" });
  S.addExpense({ amount: 28, description: "Bus pass", category: "transport" });
  ok("US23 expenses recorded", S.get().expenses.length === 2);

  /* ---------------- Sprint 2 ---------------- */
  S.setTaskComplete(t2, false);
  ok(`US08 reopen ${has("US08") ? "works" : "absent"}`,
     has("US08") ? S.findTask(t2).completed === false : S.findTask(t2).completed === true);

  A.app.go("tasks");
  ok(`US09 overdue group ${has("US09") ? "shown" : "absent"}`,
     has("US09") === /Overdue \(1\)/.test(text()));

  ok(`US15 frequency ${has("US15") ? "kept" : "forced daily"}`,
     has("US15") ? h.frequency === "threePerWeek" : S.get().habits[0].frequency === "daily");

  ok(`US20 budget period ${has("US20") ? "kept" : "forced monthly"}`,
     has("US20") ? S.get().budget.period === "weekly" : S.get().budget.period === "monthly");

  A.app.go("money");
  ok(`US21 remaining ${has("US21") ? "shown" : "absent"}`, has("US21") === /\d+\.\d\d left/.test(text()));

  if (has("US21")) {
    const s = S.budgetSummary();
    ok("US21 remaining arithmetic", Math.abs(s.remaining - (900 - 90.4)) < 0.001);
  }

  ok(`US28 notes tab ${has("US28") ? "present" : "absent"}`,
     has("US28") === qa(".nav-item").some((b) => b.textContent === "Notes"));
  if (has("US28")) {
    S.addNote({ title: "Lecture 3", body: "Graph theory" });
    S.addNote({ title: "Shopping", body: "Milk" });
    S.updateNote(S.get().notes[0].id, { title: "Shopping list" });
    ok("US29 note edited", S.get().notes[0].title === "Shopping list");
  }

  A.app.go("dashboard");
  ok(`US12 today's activities ${has("US12") ? "shown" : "absent"}`,
     has("US12") === /Today's activities/.test(text()));

  /* ---------------- Sprint 3 ---------------- */
  ok(`US24 category ${has("US24") ? "stored" : "defaulted"}`,
     has("US24") ? S.get().expenses.some((e) => e.category === "transport")
                 : S.get().expenses.every((e) => e.category === "other"));

  A.app.go("money");
  ok(`US26 history ${has("US26") ? "shown" : "absent"}`, has("US26") === /Expense history/.test(text()));
  ok(`US27 comparison ${has("US27") ? "shown" : "absent"}`, has("US27") === /Where it went/.test(text()));
  if (has("US27")) {
    const c = S.budgetComparison();
    ok("US27 categories split", c.rows.length === 2 && c.rows[0].label === "Food");
  }
  if (has("US25")) {
    const eid = S.get().expenses[0].id;
    S.updateExpense(eid, { amount: 30 });
    S.deleteExpense(S.get().expenses[1].id);
    ok("US25 edit and delete expense", S.get().expenses.length === 1 && S.get().expenses[0].amount === 30);
  }
  if (has("US26")) {
    S.addExpense({ amount: 10, description: "Old", date: "2020-01-05" });
    ok("US26 range filters", S.expenseHistory("all").count === 2 && S.expenseHistory("period").count === 1);
  }

  if (has("US28")) {
    A.app.go("notes");
    ok(`US31 notes search ${has("US31") ? "present" : "absent"}`, has("US31") === !!q(".search"));
    if (has("US31")) {
      A.views._notesSearch("graph");
      A.app.go("notes");
      ok("US31 search filters", /1 note/.test(text()) && /Lecture 3/.test(text()));
      A.views._notesSearch("");
    }
  }

  A.app.go("tasks");
  ok(`US39 task search ${has("US39") ? "present" : "absent"}`, has("US39") === !!q(".search"));
  if (has("US40")) {
    Object.assign(A.views._taskQuery, { text: "", status: "overdue", priority: "all", sort: "due" });
    A.app.go("tasks");
    ok("US40 overdue filter", /1 task/.test(text()) && /Lab report/.test(text()));
    Object.assign(A.views._taskQuery, { status: "all", sort: "title" });
    A.app.go("tasks");
    const titles = qa(".row-title").map((e) => e.textContent);
    ok("US41 sort A to Z", titles[0] === "Book dentist");
    Object.assign(A.views._taskQuery, { text: "chapter", sort: "due" });
    A.app.go("tasks");
    ok("US39 search matches", qa(".row-title").length === 1);
    Object.assign(A.views._taskQuery, { text: "", status: "all", priority: "all", sort: "due" });
  }

  ok(`US32 reminders module ${has("US32") ? "offered" : "absent"}`,
     has("US32") === !!S.get().modules.reminders);
  if (has("US33")) {
    S.setReminder(t1, D.nowLocal());
    const fired = A.reminders.check();
    ok("US33 due reminder fires", fired === 1);
    ok("US33 in-app fallback shown", /Lab report/.test(w.document.querySelector(".toast-host").textContent));
    ok("US33 fires once only", A.reminders.check() === 0);
    S.setReminder(t2, "2099-01-01T09:00");
    S.setReminderEnabled(t2, false);
    ok("US34 disable keeps time", S.findTask(t2).reminder.enabled === false && S.findTask(t2).reminder.at === "2099-01-01T09:00");
    S.setReminder(t2, null);
    ok("US34 remove", S.findTask(t2).reminder === null);
  }
  ok(`reminders.js ${n >= 3 ? "loaded" : "not shipped"}`, (n >= 3) === !!A.reminders);

  /* ---------------- Sprint 4 ---------------- */
  ok(`US36 settings ${has("US36") ? "reachable" : "absent"}`, has("US36") === !!q(".bar-action"));
  ok(`settings.js ${n >= 4 ? "loaded" : "not shipped"}`, (n >= 4) === !!A.views.settings);

  if (has("US36")) {
    A.app.go("settings");
    ok("settings screen renders", /Where your data lives/.test(text()));

    S.setProfile("Zaire");
    A.app.go("dashboard");
    ok("US42 profile greeting", /, Zaire/.test(text()));

    S.setModules(Object.assign({}, S.get().modules, { habits: false }));
    ok("US37 remove module hides tab", !qa(".nav-item").some((b) => b.textContent === "Habits"));
    ok("US37 data kept", S.get().habits.length === 1);
    S.setModules(Object.assign({}, S.get().modules, { habits: true }));
    ok("US36 add module back", qa(".nav-item").some((b) => b.textContent === "Habits"));

    ok("US43 removed: no sign in or lock", !A.has("US43") && typeof S.signIn === "undefined" &&
       !/passcode/i.test(text()));

    A.app.go("settings");
    const st = text();
    ok("US45 Export, Import and Delete All Data", /Export data/.test(st) && /Import data/.test(st) &&
       /Delete all data/.test(st));
    ok("US13 progress summary reachable from Settings", /View progress summary/.test(st));
    ok("US51 offline readiness stated", /no internet connection|offline use/i.test(st));

    const backup = S.exportData();
    S.clearModuleData("notes");
    ok("US45 clear one module", S.get().notes.length === 0);
    S.importData(backup);
    ok("US45 restore from backup", S.get().notes.length === 2);
    let threw = false;
    try { S.importData('{"nope":1}'); } catch (e) { threw = true; }
    let threw2 = false;
    try { S.checkBackup("not json at all"); } catch (e) { threw2 = true; }
    ok("US45 rejects a non-backup", threw && threw2 && S.get().notes.length === 2);

    for (let i = 0; i < 5; i++) A.app.go("money");
    A.app.go("dashboard");
    const order = qa(".dash-block").map((b) => b.getAttribute("data-module"));
    ok("US38 most used module first", order[0] === "money");

    ok("US13 summary shown", /This week/.test(text()));
    const p = S.progressSummary();
    ok("US13 counts this week", typeof p.tasksThis === "number" && p.habitCount === 1);

    ok("US44 size reported", A.storage.sizeBytes(S.get()) > 0);
  }

  /* ---------------- Sprint 5 ---------------- */
  ok(`coach ${n >= 5 ? "loaded" : "not shipped"}`, (n >= 5) === !!A.coach);
  if (has("US47")) {
    for (let i = 0; i < 8; i++) S.addTask({ title: "H" + i, priority: "high" });
    A.app.go("dashboard");
    ok("US47 insight on dashboard", !!q(".insight"));
    ok("US49 figures quoted", /open tasks are high priority/.test(text()));
    const first = A.coach.analyse().insights[0].id;
    S.dismissInsight(first);
    ok("US48 dismiss hides it", A.coach.analyse().insights.every((i) => i.id !== first));
    S.restoreInsights();
  }

  /* ---------------- Sprint 5, interactive design ---------------- */
  const css = Array.from(w.document.querySelectorAll("style")).map((x) => x.textContent).join("");
  ok(`design layer ${n >= 5 ? "loaded" : "not shipped"}`, (n >= 5) === /data-screen="tasks"\]/.test(css));
  if (has("US55")) {
    A.app.go("tasks");
    ok("US55 screen colour hook set", q("#app").getAttribute("data-screen") === "tasks");
    ok("US55 tabs carry module ids", qa(".nav-item[data-tab]").length >= 4);
  }
  if (has("US53")) {
    const fid = S.addTask({ title: "Fresh one" });
    ok("US53 new item marked for feedback", S.isRecent(fid) && !!q(".row.is-fresh"));
    A.app.go("notes");
    ok("US53 screen change animates", !!q(".main.is-entering"));
  }
  if (has("US54")) {
    const before = S.get().tasks.length;
    const victim = S.get().tasks[0];
    A.ui.removeWithUndo("Delete?", "Task deleted", () => S.deleteTask(victim.id));
    ok("US54 deleted at once", S.get().tasks.length === before - 1);
    const undo = q(".toast-action");
    ok("US54 Undo offered", !!undo && undo.textContent === "Undo");
    undo.click();
    ok("US54 Undo puts it back in place", S.get().tasks.length === before && S.get().tasks[0].id === victim.id);
  } else {
    const before = S.get().tasks.length;
    let asked = false;
    const keep = w.confirm;
    w.confirm = () => { asked = true; return false; };
    A.ui.removeWithUndo("Delete?", "Task deleted", () => S.deleteTask(S.get().tasks[0].id));
    w.confirm = keep;
    ok("before Sprint 5 a deletion asks first", asked && S.get().tasks.length === before);
  }
  if (has("US52")) {
    Object.defineProperty(w.navigator, "onLine", { value: false, configurable: true });
    A.app.render();
    ok("US52 offline status shown", !!q(".conn-pill") && /Offline/.test(q(".conn-pill").textContent));
    Object.defineProperty(w.navigator, "onLine", { value: true, configurable: true });
    A.app.render();
    ok("US52 hidden when online", !q(".conn-pill"));
  }
  if (has("US56")) {
    S.setTheme("dark");
    ok("US56 dark theme applied", w.document.documentElement.getAttribute("data-theme") === "dark");
    S.setTheme("device");
    ok("US56 match device", !w.document.documentElement.hasAttribute("data-theme"));
  }

  /* ---------------- Sprint 4 reset, last because it wipes ---------------- */
  if (has("US46")) {
    S.reset();
    ok("US46 reset returns to onboarding", !!q(".module-list") && S.get().tasks.length === 0);
  }

  ok("persists to localStorage", n >= 4 || !!w.localStorage.getItem(A.storage.key()));
  ok("no runtime errors", env.errs.length === 0);
  if (env.errs.length) console.log("   errors:", env.errs);
}

for (let n = 1; n <= 5; n++) if (!only || only === n) suite(n);
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) console.log("Failures:\n  " + failures.join("\n  "));
// The reminder checker runs on an interval, which would keep Node alive.
process.exit(fail ? 1 : 0);
