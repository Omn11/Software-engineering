const { JSDOM } = require("jsdom");
const fs = require("fs");
const dom = new JSDOM(fs.readFileSync("/home/claude/pmw/index.html", "utf8"), {
  runScripts: "dangerously",
  resources: undefined,
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const w = dom.window;
const errs = [];
w.addEventListener("error", (e) => errs.push("window error: " + e.message));
["core", "ui", "views", "app"].forEach((n) => {
  w.eval(fs.readFileSync(`/home/claude/pmw/js/${n}.js`, "utf8"));
});
w.document.dispatchEvent(new w.Event("DOMContentLoaded"));

const q = (s) => w.document.querySelector(s);
const qa = (s) => Array.from(w.document.querySelectorAll(s));
const check = (label, cond) => console.log((cond ? "PASS " : "FAIL ") + label);

// Onboarding gate (US35)
check("onboarding shows first", !!q(".module-list"));
check("notes module offered", qa(".module-name").some(e => e.textContent === "Notes"));
qa(".module")[5] && null;
q(".pad .btn").click(); // Continue

check("dashboard after setup", !!q(".bar-title") && q(".bar-title").textContent === "Personal Manager");
check("nav has 5 tabs", qa(".nav-item").length === 5);

// Tasks
const A = w.App;
A.state.addTask({ title: "Submit lab report", priority: "high", dueDate: A.dates.shift(-2) });
A.state.addTask({ title: "Read chapter 4", priority: "medium", dueDate: A.dates.today() });
A.state.addTask({ title: "Book dentist", priority: "low", dueDate: null });
A.app.go("tasks");
check("overdue group rendered (US09)", /Overdue \(1\)/.test(w.document.body.textContent));
check("three task rows", qa(".row").length === 3);

// Complete then reopen (US07 / US08)
const t0 = A.state.get().tasks.filter(t => t.title === "Read chapter 4")[0];
A.state.setTaskComplete(t0.id, true);
check("task completed", A.state.get().tasks.find(t => t.id === t0.id).completed === true);
A.state.setTaskComplete(t0.id, false);
check("task reopened (US08)", A.state.get().tasks.find(t => t.id === t0.id).completed === false);

// Task detail + edit + delete (US04 / US03)
A.app.openTask(t0.id);
check("detail screen", /Read chapter 4/.test(w.document.body.textContent));
A.state.updateTask(t0.id, { title: "Read chapter 5" });
check("task edited", A.state.get().tasks.find(t => t.id === t0.id).title === "Read chapter 5");

// Habits (US14-18)
A.state.addHabit("Gym", "threePerWeek");
const h = A.state.get().habits[0];
A.state.toggleHabitDay(h.id, A.dates.today());
let p = A.state.habitProgress(A.state.get().habits[0]);
check("habit progress counts (US17)", p.doneThisWeek === 1 && p.target === 3);
A.state.updateHabit(h.id, { frequency: "daily" });
check("habit frequency edited (US15/US18)", A.state.get().habits[0].frequency === "daily");
p = A.state.habitProgress(A.state.get().habits[0]);
check("daily streak computed", p.streak === 1);
A.app.go("habits");
check("habits screen renders", qa(".week").length === 1);

// Budget + expenses (US19-23)
A.state.setBudget(900, "monthly");
A.state.addExpense({ amount: 62.4, description: "Groceries" });
A.state.addExpense({ amount: 28, description: "Bus pass" });
const s = A.state.budgetSummary();
check("remaining budget correct (US21)", Math.abs(s.remaining - 809.6) < 0.001);
check("period respected (US20)", s.period === "monthly");
A.state.setBudget(300, "weekly");
check("budget edited (US22)", A.state.budgetSummary().amount === 300);
A.app.go("money");
check("money screen renders", /left/.test(w.document.body.textContent));

// Notes (US28-30)
A.state.addNote({ title: "Lecture 3", body: "Graphs" });
const n = A.state.get().notes[0];
A.state.updateNote(n.id, { title: "Lecture 3 revised" });
check("note edited (US29)", A.state.get().notes[0].title === "Lecture 3 revised");
A.app.go("notes");
check("notes screen renders", /Lecture 3 revised/.test(w.document.body.textContent));
A.state.deleteNote(n.id);
check("note deleted (US30)", A.state.get().notes.length === 0);

// Sheet opens
A.views.taskForm(null);
check("form sheet opens", !!q(".sheet-title"));
A.ui.closeSheet();
check("form sheet closes", !q(".sheet"));

// Module gating
A.state.setModules({ tasks: true, habits: false, budget: false, expenses: false, notes: false, reminders: false });
check("tabs reduce to 2", qa(".nav-item").length === 2);

// Persistence
check("saved to localStorage", !!w.localStorage.getItem("personal-manager:v1"));

console.log(errs.length ? "ERRORS: " + errs.join("; ") : "no window errors");
