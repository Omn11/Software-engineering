/* ===========================================================================
   core.js
   Dates, storage, application state, and one function per user story.

   The story ID sits in the comment above each function so the backlog and
   this file can be read against each other during a sprint review.
   =========================================================================== */

var App = window.App || {};
window.App = App;

/* ---------------------------------------------------------------- dates ---
   Dates are stored as "YYYY-MM-DD" strings. They sort and compare
   correctly with < and === so no date library is needed.
--------------------------------------------------------------------------- */
App.dates = (function () {
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function key(d) {
    d = d || new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function today() { return key(new Date()); }

  function shift(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return key(d);
  }

  function format(k) {
    if (!k) return "No due date";
    if (k === today()) return "Today";
    if (k === shift(1)) return "Tomorrow";
    if (k === shift(-1)) return "Yesterday";
    var p = k.split("-");
    var label = Number(p[2]) + " " + MONTHS[Number(p[1]) - 1];
    return p[0] === today().slice(0, 4) ? label : label + " " + p[0];
  }

  function monthLabel(k) {
    var p = k.split("-");
    return MONTHS[Number(p[1]) - 1] + " " + p[0];
  }

  // "2026-11-03T14:30" to "3 Nov, 14:30"
  function formatDateTime(dt) {
    if (!dt) return "";
    var parts = dt.split("T");
    return format(parts[0]) + ", " + (parts[1] || "").slice(0, 5);
  }

  function nowLocal() {
    var d = new Date();
    return key(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" +
           String(d.getMinutes()).padStart(2, "0");
  }

  function overdue(k) { return !!k && k < today(); }

  // Monday first, matching the week strip in the interface sketches.
  function weekKeys(offsetWeeks) {
    var now = new Date();
    var dow = (now.getDay() + 6) % 7;
    var monday = new Date(now);
    monday.setDate(now.getDate() - dow + 7 * (offsetWeeks || 0));
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(monday);
      d.setDate(monday.getDate() + i);
      out.push(key(d));
    }
    return out;
  }

  function monthStart(offsetMonths) {
    var d = new Date();
    return key(new Date(d.getFullYear(), d.getMonth() + (offsetMonths || 0), 1));
  }

  function monthEnd(offsetMonths) {
    var d = new Date();
    return key(new Date(d.getFullYear(), d.getMonth() + 1 + (offsetMonths || 0), 0));
  }

  return {
    key: key, today: today, shift: shift, format: format,
    monthLabel: monthLabel, formatDateTime: formatDateTime, nowLocal: nowLocal,
    overdue: overdue, weekKeys: weekKeys, monthStart: monthStart,
    monthEnd: monthEnd,
    WEEK_LABELS: ["M", "T", "W", "T", "F", "S", "S"]
  };
})();

/* -------------------------------------------------------------- storage ---
   US44 Store Data on the Device.
   Everything lives in the browser on this device. There is no server, no
   account and no network request anywhere in this codebase.

   Each sprint build keeps its own key so that opening the Sprint 1 and
   Sprint 5 builds in the same browser never mixes their data.
--------------------------------------------------------------------------- */
App.storage = (function () {
  function key() { return "personal-manager:sprint-" + App.config.sprint; }

  function blank() {
    return {
      version: 2,
      setupComplete: false,
      modules: {
        tasks: true, habits: true, budget: true, expenses: true,
        notes: App.has("US28"),
        reminders: App.has("US32")
      },
      tasks: [],
      habits: [],
      budget: null,
      expenses: [],
      notes: [],
      coach: { dismissed: {} },
      usage: {},
      profile: null,
      theme: "device"
    };
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(key());
      if (!raw) return blank();
      return normalise(JSON.parse(raw));
    } catch (err) {
      console.warn("Could not read saved data, starting fresh.", err);
      return blank();
    }
  }

  // Fills in anything an older save is missing, so it still opens.
  function normalise(parsed) {
    var base = blank();
    Object.keys(base).forEach(function (k) {
      if (parsed[k] !== undefined && parsed[k] !== null) base[k] = parsed[k];
    });
    base.modules = Object.assign(blank().modules, parsed.modules || {});
    base.coach = Object.assign({ dismissed: {} }, parsed.coach || {});
    base.expenses = base.expenses.map(function (e) {
      return Object.assign({ category: "other" }, e);
    });
    base.tasks = base.tasks.map(function (t) {
      return Object.assign({ reminder: null }, t);
    });
    return base;
  }

  function save(state) {
    try {
      window.localStorage.setItem(key(), JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn("Could not save data.", err);
      return false;
    }
  }

  function clear() {
    try { window.localStorage.removeItem(key()); } catch (err) { /* nothing to clear */ }
  }

  function sizeBytes(state) {
    try { return new Blob([JSON.stringify(state)]).size; }
    catch (err) { return JSON.stringify(state).length; }
  }

  return {
    key: key, load: load, save: save, clear: clear, blank: blank,
    normalise: normalise, sizeBytes: sizeBytes
  };
})();

/* ---------------------------------------------------------------- state --- */
App.state = (function () {
  var data = App.storage.load();
  var listeners = [];

  function id(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" +
           Math.random().toString(36).slice(2, 7);
  }

  function commit() {
    App.storage.save(data);
    listeners.forEach(function (fn) { fn(data); });
  }

  function get() { return data; }
  function subscribe(fn) { listeners.push(fn); }

  /* US53 Visual Feedback on Actions.
     Remembers what changed in the last moment, so the redraw that follows
     can animate exactly that item and nothing else.                      */
  var recent = {};
  function touch(itemId) {
    if (!App.has("US53") || !itemId) return;
    recent[itemId] = Date.now();
  }
  function isRecent(itemId) {
    return !!recent[itemId] && Date.now() - recent[itemId] < 900;
  }
  function buzz() {
    // A short tap on phones that support it. Ignored everywhere else.
    if (App.has("US53") && navigator.vibrate) {
      try { navigator.vibrate(12); } catch (err) { /* not allowed here */ }
    }
  }

  /* Removes one record and returns it with its position, so that US54 can
     put it back exactly where it was.                                    */
  function removeItem(kind, itemId) {
    var list = data[kind];
    var index = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === itemId) { index = i; break; }
    if (index === -1) return null;
    var item = list[index];
    data[kind] = list.slice(0, index).concat(list.slice(index + 1));
    commit();
    return { kind: kind, item: item, index: index };
  }

  // US54 Undo a Deletion
  function restoreItem(removed) {
    if (!removed) return;
    var list = data[removed.kind].slice();
    if (list.some(function (x) { return x.id === removed.item.id; })) return;
    list.splice(Math.min(removed.index, list.length), 0, removed.item);
    data[removed.kind] = list;
    touch(removed.item.id);
    commit();
  }

  /* ================================================== modules ====== */

  // US35 Select Modules (first run).
  // US36 Add Modules Later, US37 Remove Modules: the same call from Settings.
  // Removing a module hides it. Its data is kept, so adding it back later
  // restores everything. Deleting the data is a separate action (US45).
  function setModules(modules) {
    data.modules = Object.assign({}, data.modules, modules, { tasks: true });
    data.setupComplete = true;
    commit();
  }

  /* ==================================================== tasks ====== */

  // US01 Quick Task Creation, US02 Add Task Details,
  // US05 Set Task Priority, US06 Set a Due Date
  function addTask(fields) {
    data.tasks.unshift({
      id: id("task"),
      title: String(fields.title).trim(),
      description: (fields.description || "").trim(),
      priority: fields.priority || "medium",
      dueDate: fields.dueDate || null,
      completed: false,
      completedOn: null,
      createdAt: Date.now(),
      reminder: fields.reminder || null
    });
    touch(data.tasks[0].id);
    commit();
    return data.tasks[0].id;
  }

  // US03 Edit or Delete a Task (edit)
  function updateTask(taskId, changes) {
    data.tasks = data.tasks.map(function (t) {
      return t.id === taskId ? Object.assign({}, t, changes) : t;
    });
    commit();
  }

  // US03 Edit or Delete a Task (delete)
  function deleteTask(taskId) {
    return removeItem("tasks", taskId);
  }

  // US07 Mark a Task Complete. US08 Reopen a Completed Task.
  // Before US08 exists, a completed task cannot be reopened.
  function setTaskComplete(taskId, complete) {
    if (!complete && !App.has("US08")) return;
    touch(taskId);
    if (complete) buzz();
    updateTask(taskId, {
      completed: complete,
      completedOn: complete ? App.dates.today() : null
    });
  }

  /* ================================================ reminders ====== */

  // US32 Set a Reminder, US34 Edit or Disable a Reminder.
  // at is a local "YYYY-MM-DDTHH:MM" string. Passing null removes it.
  function setReminder(taskId, at) {
    updateTask(taskId, {
      reminder: at ? { at: at, enabled: true, firedAt: null } : null
    });
  }

  // US34 Edit or Disable a Reminder (disable without deleting)
  function setReminderEnabled(taskId, enabled) {
    var t = findTask(taskId);
    if (!t || !t.reminder) return;
    updateTask(taskId, {
      reminder: Object.assign({}, t.reminder, { enabled: enabled })
    });
  }

  // US33 Receive a Reminder: marks a reminder as delivered so it fires once.
  function markReminderFired(taskId) {
    var t = findTask(taskId);
    if (!t || !t.reminder) return;
    updateTask(taskId, {
      reminder: Object.assign({}, t.reminder, { firedAt: Date.now() })
    });
  }

  function findTask(taskId) {
    return data.tasks.filter(function (t) { return t.id === taskId; })[0];
  }

  /* =================================================== habits ====== */

  // US14 Create a Habit, US15 Set Habit Frequency.
  // Before US15 exists every habit is daily, but the field is still written
  // so that habits created early keep working once frequency arrives.
  function addHabit(name, frequency) {
    data.habits.push({
      id: id("habit"),
      name: String(name).trim(),
      frequency: App.has("US15") ? (frequency || "daily") : "daily",
      completions: [],
      createdAt: Date.now()
    });
    touch(data.habits[data.habits.length - 1].id);
    commit();
  }

  // US16 Complete a Habit
  function toggleHabitDay(habitId, dayKey) {
    touch(habitId + ":" + dayKey);
    buzz();
    data.habits = data.habits.map(function (h) {
      if (h.id !== habitId) return h;
      var done = h.completions.indexOf(dayKey) !== -1;
      return Object.assign({}, h, {
        completions: done
          ? h.completions.filter(function (d) { return d !== dayKey; })
          : h.completions.concat([dayKey])
      });
    });
    commit();
  }

  // US18 Edit or Remove a Habit (edit)
  function updateHabit(habitId, changes) {
    data.habits = data.habits.map(function (h) {
      return h.id === habitId ? Object.assign({}, h, changes) : h;
    });
    commit();
  }

  // US18 Edit or Remove a Habit (remove)
  function deleteHabit(habitId) {
    return removeItem("habits", habitId);
  }

  /* =================================================== budget ====== */

  // US19 Create a Budget, US20 Set a Budget Period, US22 (edit)
  function setBudget(amount, period) {
    data.budget = {
      amount: Number(amount),
      period: App.has("US20") ? (period || "monthly") : "monthly",
      startedAt: data.budget ? data.budget.startedAt : App.dates.today()
    };
    commit();
  }

  // US22 Edit or Delete a Budget (delete)
  function deleteBudget() {
    data.budget = null;
    commit();
  }

  /* ================================================= expenses ====== */

  var CATEGORIES = [
    { value: "food", label: "Food" },
    { value: "transport", label: "Transport" },
    { value: "study", label: "Study" },
    { value: "bills", label: "Bills" },
    { value: "leisure", label: "Leisure" },
    { value: "other", label: "Other" }
  ];

  function categoryLabel(v) {
    var c = CATEGORIES.filter(function (x) { return x.value === v; })[0];
    return c ? c.label : "Other";
  }

  // US23 Record an Expense, US24 Categorize an Expense
  function addExpense(fields) {
    data.expenses.unshift({
      id: id("exp"),
      amount: Number(fields.amount),
      description: String(fields.description).trim(),
      date: fields.date || App.dates.today(),
      category: App.has("US24") ? (fields.category || "other") : "other",
      createdAt: Date.now()
    });
    touch(data.expenses[0].id);
    commit();
  }

  // US25 Edit or Delete an Expense (edit)
  function updateExpense(expenseId, changes) {
    data.expenses = data.expenses.map(function (e) {
      return e.id === expenseId ? Object.assign({}, e, changes) : e;
    });
    commit();
  }

  // US25 Edit or Delete an Expense (delete)
  function deleteExpense(expenseId) {
    return removeItem("expenses", expenseId);
  }

  /* ==================================================== notes ====== */

  // US28 Create a Note
  function addNote(fields) {
    data.notes.unshift({
      id: id("note"),
      title: String(fields.title).trim(),
      body: (fields.body || "").trim(),
      updatedAt: Date.now()
    });
    touch(data.notes[0].id);
    commit();
  }

  // US29 Edit a Note
  function updateNote(noteId, changes) {
    data.notes = data.notes.map(function (n) {
      return n.id === noteId
        ? Object.assign({}, n, changes, { updatedAt: Date.now() })
        : n;
    });
    commit();
  }

  // US30 Delete a Note
  function deleteNote(noteId) {
    return removeItem("notes", noteId);
  }

  /* ================================================ derived ======== */

  // The start of the current budget period. Shared by US21 and US27 so
  // both stories always agree on which spending counts.
  function periodStart(period) {
    return period === "weekly" ? App.dates.weekKeys()[0] : App.dates.monthStart();
  }

  // US21 View Remaining Budget.
  // Acceptance rule: spending is counted from the start of the current
  // period, meaning the calendar month for a monthly budget and the current
  // Monday for a weekly one.
  function budgetSummary() {
    if (!data.budget) return null;
    var from = periodStart(data.budget.period);
    var spent = data.expenses.reduce(function (sum, e) {
      return e.date >= from ? sum + e.amount : sum;
    }, 0);
    return {
      amount: data.budget.amount,
      period: data.budget.period,
      from: from,
      spent: spent,
      remaining: data.budget.amount - spent,
      ratio: data.budget.amount > 0 ? Math.min(spent / data.budget.amount, 1) : 0
    };
  }

  // US26 View Expense History.
  // range is "period", "last-month", "all". Returns groups by month,
  // newest first, each with its own total.
  function expenseHistory(range) {
    var list = data.expenses.slice();
    if (range === "period" && data.budget) {
      var from = periodStart(data.budget.period);
      list = list.filter(function (e) { return e.date >= from; });
    } else if (range === "period") {
      var ms = App.dates.monthStart();
      list = list.filter(function (e) { return e.date >= ms; });
    } else if (range === "last-month") {
      var a = App.dates.monthStart(-1), b = App.dates.monthEnd(-1);
      list = list.filter(function (e) { return e.date >= a && e.date <= b; });
    }
    list.sort(function (x, y) {
      if (x.date !== y.date) return x.date < y.date ? 1 : -1;
      return y.createdAt - x.createdAt;
    });
    var groups = [];
    list.forEach(function (e) {
      var label = App.dates.monthLabel(e.date);
      var g = groups[groups.length - 1];
      if (!g || g.label !== label) {
        g = { label: label, items: [], total: 0 };
        groups.push(g);
      }
      g.items.push(e);
      g.total += e.amount;
    });
    return {
      groups: groups,
      total: list.reduce(function (s, e) { return s + e.amount; }, 0),
      count: list.length
    };
  }

  // US27 Compare Expenses With Budget.
  // Acceptance rule: uses the same period as US21. Each category shows what
  // was spent and what share of the whole budget that is. Pace compares how
  // far through the period we are with how much of the budget is gone.
  function budgetComparison() {
    var s = budgetSummary();
    if (!s) return null;
    var byCat = {};
    data.expenses.forEach(function (e) {
      if (e.date < s.from) return;
      byCat[e.category] = (byCat[e.category] || 0) + e.amount;
    });
    var rows = Object.keys(byCat).map(function (c) {
      return {
        category: c,
        label: categoryLabel(c),
        spent: byCat[c],
        shareOfBudget: s.amount > 0 ? byCat[c] / s.amount : 0,
        shareOfSpending: s.spent > 0 ? byCat[c] / s.spent : 0
      };
    }).sort(function (a, b) { return b.spent - a.spent; });

    var elapsed;
    if (s.period === "weekly") {
      elapsed = (App.dates.weekKeys().indexOf(App.dates.today()) + 1) / 7;
    } else {
      var now = new Date();
      elapsed = now.getDate() /
        new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    }
    var used = s.amount > 0 ? s.spent / s.amount : 0;
    var status = used > 1 ? "over"
               : used > elapsed + 0.1 ? "ahead"
               : "on-track";

    return { summary: s, rows: rows, elapsed: elapsed, used: used, status: status };
  }

  // US17 View Habit Progress. Weekly target depends on US15.
  var WEEKLY_TARGET = { daily: 7, threePerWeek: 3, weekly: 1 };

  function habitProgress(habit) {
    var week = App.dates.weekKeys();
    var doneThisWeek = week.filter(function (d) {
      return habit.completions.indexOf(d) !== -1;
    }).length;
    var target = WEEKLY_TARGET[habit.frequency] || 7;
    var streak = null;
    if (habit.frequency === "daily") {
      streak = 0;
      for (var i = 0; i < 400; i++) {
        if (habit.completions.indexOf(App.dates.shift(-i)) !== -1) streak++;
        else if (i > 0) break;
      }
    }
    return {
      doneThisWeek: doneThisWeek, target: target,
      ratio: Math.min(doneThisWeek / target, 1),
      met: doneThisWeek >= target, streak: streak,
      total: habit.completions.length
    };
  }

  // US13 View Progress Summary.
  // This week against last week, across every selected module.
  function progressSummary() {
    var thisWeek = App.dates.weekKeys(0);
    var lastWeek = App.dates.weekKeys(-1);
    function inWeek(k, w) { return !!k && k >= w[0] && k <= w[6]; }

    var done = data.tasks.filter(function (t) { return t.completed; });
    var tasksThis = done.filter(function (t) { return inWeek(t.completedOn, thisWeek); }).length;
    var tasksLast = done.filter(function (t) { return inWeek(t.completedOn, lastWeek); }).length;

    var habitsOnTarget = data.habits.filter(function (h) {
      return habitProgress(h).met;
    }).length;

    var checkinsThis = 0, checkinsLast = 0;
    data.habits.forEach(function (h) {
      h.completions.forEach(function (c) {
        if (inWeek(c, thisWeek)) checkinsThis++;
        if (inWeek(c, lastWeek)) checkinsLast++;
      });
    });

    var spentThis = 0, spentLast = 0;
    data.expenses.forEach(function (e) {
      if (inWeek(e.date, thisWeek)) spentThis += e.amount;
      if (inWeek(e.date, lastWeek)) spentLast += e.amount;
    });

    return {
      tasksThis: tasksThis, tasksLast: tasksLast,
      habitsOnTarget: habitsOnTarget, habitCount: data.habits.length,
      checkinsThis: checkinsThis, checkinsLast: checkinsLast,
      spentThis: spentThis, spentLast: spentLast
    };
  }

  /* =================================================== usage ======= */

  // US38 Adaptive Dashboard.
  // Each visit to a module adds to its score. The score halves every 14
  // days without use, so the dashboard follows what the user does now,
  // not what they did once a month ago.
  var HALF_LIFE_DAYS = 14;

  function decayed(entry, now) {
    if (!entry) return 0;
    var days = (now - entry.last) / 86400000;
    return entry.score * Math.pow(0.5, days / HALF_LIFE_DAYS);
  }

  function recordVisit(module) {
    if (!App.has("US38")) return;
    var now = Date.now();
    var prev = data.usage[module];
    data.usage[module] = { score: decayed(prev, now) + 1, last: now };
    App.storage.save(data); // no redraw needed for a visit count
  }

  function usageScore(module) { return decayed(data.usage[module], Date.now()); }

  /* ========================================= profile and theme ===== */

  // US42 Create a User Profile
  function setProfile(name) {
    data.profile = {
      name: String(name).trim(),
      createdAt: data.profile ? data.profile.createdAt : Date.now()
    };
    commit();
  }

  /* US43 Sign In and Sign Out was removed from the backlog in Sprint 4.
     The application runs only on the user's own device and never talks to
     a server, so there is no account to sign in to. See the Sprint 4
     report for the reasoning.                                            */

  // US56 Choose a Theme
  function setTheme(theme) {
    data.theme = theme === "light" || theme === "dark" ? theme : "device";
    commit();
  }

  /* =========================================== data control ======== */

  // US45 Manage Stored Data (export)
  function exportData() {
    return JSON.stringify({
      app: "personal-manager",
      exportedAt: new Date().toISOString(),
      sprint: App.config.sprint,
      data: data
    }, null, 2);
  }

  // US45 Manage Stored Data (import). Replaces current data entirely.
  // A file that is not a Personal Manager backup is rejected unchanged.
  function checkBackup(text) {
    var parsed;
    try { parsed = JSON.parse(text); }
    catch (err) { throw new Error("This file is not a Personal Manager backup."); }
    if (!parsed || parsed.app !== "personal-manager" || !parsed.data ||
        typeof parsed.data !== "object" || !Array.isArray(parsed.data.tasks)) {
      throw new Error("This file is not a Personal Manager backup.");
    }
    return parsed;
  }

  function importData(text) {
    var parsed = checkBackup(text);
    data = App.storage.normalise(parsed.data);
    commit();
  }

  // US45 Manage Stored Data (clear one module's records)
  function clearModuleData(module) {
    if (module === "tasks") data.tasks = [];
    if (module === "habits") data.habits = [];
    if (module === "budget") data.budget = null;
    if (module === "expenses") data.expenses = [];
    if (module === "notes") data.notes = [];
    commit();
  }

  // US46 Reset Application Data
  function reset() {
    App.storage.clear();
    data = App.storage.blank();
    commit();
  }

  /* ====================================================== coach ===== */

  // US48 Dismiss an Insight
  function dismissInsight(insightId) {
    data.coach.dismissed[insightId] = Date.now();
    commit();
  }

  function restoreInsights() {
    data.coach = { dismissed: {} };
    commit();
  }

  return {
    get: get, subscribe: subscribe,
    setModules: setModules,
    addTask: addTask, updateTask: updateTask, deleteTask: deleteTask,
    setTaskComplete: setTaskComplete, findTask: findTask,
    setReminder: setReminder, setReminderEnabled: setReminderEnabled,
    markReminderFired: markReminderFired,
    addHabit: addHabit, toggleHabitDay: toggleHabitDay,
    updateHabit: updateHabit, deleteHabit: deleteHabit,
    setBudget: setBudget, deleteBudget: deleteBudget,
    addExpense: addExpense, updateExpense: updateExpense, deleteExpense: deleteExpense,
    addNote: addNote, updateNote: updateNote, deleteNote: deleteNote,
    budgetSummary: budgetSummary, expenseHistory: expenseHistory,
    budgetComparison: budgetComparison, habitProgress: habitProgress,
    progressSummary: progressSummary,
    recordVisit: recordVisit, usageScore: usageScore,
    setProfile: setProfile, setTheme: setTheme,
    isRecent: isRecent, restoreItem: restoreItem,
    exportData: exportData, importData: importData, checkBackup: checkBackup,
    clearModuleData: clearModuleData, reset: reset,
    dismissInsight: dismissInsight, restoreInsights: restoreInsights,
    CATEGORIES: CATEGORIES, categoryLabel: categoryLabel,
    FREQUENCY_LABELS: {
      daily: "Every day", threePerWeek: "3 times a week", weekly: "Once a week"
    }
  };
})();
