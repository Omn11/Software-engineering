/* ===========================================================================
   core.js
   Dates, storage, application state, and one action per user story.

   Everything attaches to a single global called App so the files can be
   loaded with plain script tags in index.html. No modules, no bundler, no
   build step. A new team member can open any file and read it top to bottom.
   =========================================================================== */

var App = window.App || {};
window.App = App;

/* ---------------------------------------------------------------- dates ---
   Dates are stored as plain "YYYY-MM-DD" strings, never timestamps.
   The app only needs day level accuracy, and these strings sort and compare
   correctly with < and === so no date library is needed.
--------------------------------------------------------------------------- */
App.dates = (function () {
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function key(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function today() {
    return key(new Date());
  }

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

  function overdue(k) {
    return !!k && k < today();
  }

  // Monday first, matching the week strip in the interface sketches.
  function weekKeys() {
    var now = new Date();
    var dow = (now.getDay() + 6) % 7;
    var monday = new Date(now);
    monday.setDate(now.getDate() - dow);
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(monday);
      d.setDate(monday.getDate() + i);
      out.push(key(d));
    }
    return out;
  }

  function monthStart() {
    var d = new Date();
    return key(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  return {
    key: key,
    today: today,
    shift: shift,
    format: format,
    overdue: overdue,
    weekKeys: weekKeys,
    monthStart: monthStart,
    WEEK_LABELS: ["M", "T", "W", "T", "F", "S", "S"]
  };
})();

/* -------------------------------------------------------------- storage ---
   Everything lives in the browser on this device. There is no server, no
   account and no network request anywhere in this codebase.
--------------------------------------------------------------------------- */
App.storage = (function () {
  var KEY = "personal-manager:v1";

  function blank() {
    return {
      setupComplete: false,
      modules: {
        tasks: true,
        habits: true,
        budget: true,
        expenses: true,
        notes: true,
        reminders: false
      },
      tasks: [],
      habits: [],
      budget: null,
      expenses: [],
      notes: [],
      preferences: {
        theme: "light",
        accent: "slate"
      }
    };
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return blank();
      var parsed = JSON.parse(raw);
      var base = blank();
      // Shallow merge so data saved by an earlier build still opens.
      Object.keys(base).forEach(function (k) {
        if (parsed[k] !== undefined) base[k] = parsed[k];
      });
      base.modules = Object.assign(blank().modules, parsed.modules || {});
      return base;
    } catch (err) {
      console.warn("Could not read saved data, starting fresh.", err);
      return blank();
    }
  }

  function save(state) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Could not save data.", err);
    }
  }

  function clear() {
    try {
      window.localStorage.removeItem(KEY);
    } catch (err) {
      console.warn("Could not clear data.", err);
    }
  }

  return { load: load, save: save, clear: clear, blank: blank };
})();

/* ---------------------------------------------------------------- state ---
   One function per user story. The story ID sits in the comment above each
   one so the backlog document and this file can be read against each other
   during the sprint review.
--------------------------------------------------------------------------- */
App.state = (function () {
  var data = App.storage.load();
  var listeners = [];
  var ACCENTS = {
    blue: "#2459a6",
    green: "#236b4d",
    purple: "#6941a5",
    coral: "#a23d32"
  };

  function normalizedPreferences(preferences) {
    preferences = preferences || {};
    return {
      theme: preferences.theme === "dark" ? "dark" : "light",
      accent: Object.prototype.hasOwnProperty.call(ACCENTS, preferences.accent)
        ? preferences.accent
        : "slate"
    };
  }

  function applyPreferences() {
    var preferences = normalizedPreferences(data.preferences);
    data.preferences = preferences;
    document.documentElement.setAttribute("data-theme", preferences.theme);
    if (preferences.accent === "slate") {
      document.documentElement.style.removeProperty("--accent");
    } else {
      document.documentElement.style.setProperty(
        "--accent",
        ACCENTS[preferences.accent]
      );
    }
  }

  applyPreferences();

  function id(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" +
           Math.random().toString(36).slice(2, 7);
  }

  function commit() {
    applyPreferences();
    App.storage.save(data);
    listeners.forEach(function (fn) { fn(data); });
  }

  function get() { return data; }

  function subscribe(fn) { listeners.push(fn); }

  function setPreferences(changes) {
    data.preferences = normalizedPreferences(
      Object.assign({}, data.preferences, changes)
    );
    commit();
  }

  /* --- modules ------------------------------------------------------- */

  // US35 Select Modules
  function setModules(modules) {
    data.modules = modules;
    data.setupComplete = true;
    commit();
  }

  // US37 Remove a Module
  function setModuleEnabled(moduleKey, enabled) {
    if (moduleKey === "tasks") return;
    // Ignore module names that do not exist.
    if (!Object.prototype.hasOwnProperty.call(data.modules, moduleKey)) return;

    data.modules[moduleKey] = !!enabled;
    commit();
  }

  /* --- tasks --------------------------------------------------------- */

  // US01 Quick Task Creation, US02 Add Task Details,
  // US05 Set Task Priority, US06 Set a Due Date
  function addTask(fields) {
    data.tasks.unshift({
      id: id("task"),
      title: String(fields.title).trim(),
      description: (fields.description || "").trim(),
      priority: fields.priority || "medium",
      dueDate: fields.dueDate || null,
      reminderAt: fields.reminderAt || null,
      completed: false,
      completedOn: null,
      createdAt: Date.now()
    });
    commit();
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
    data.tasks = data.tasks.filter(function (t) { return t.id !== taskId; });
    commit();
  }

  // US07 Mark a Task Complete, US08 Reopen a Completed Task.
  // These are one function because the only difference is the direction.
  function setTaskComplete(taskId, complete) {
    updateTask(taskId, {
      completed: complete,
      completedOn: complete ? App.dates.today() : null
    });
  }

  /* --- habits -------------------------------------------------------- */

  // US14 Create a Habit, US15 Set Habit Frequency
  function addHabit(name, frequency) {
    data.habits.push({
      id: id("habit"),
      name: String(name).trim(),
      frequency: frequency || "daily",
      completions: [],
      createdAt: Date.now()
    });
    commit();
  }

  // US16 Complete a Habit
  function toggleHabitDay(habitId, dayKey) {
    data.habits = data.habits.map(function (h) {
      if (h.id !== habitId) return h;
      var done = h.completions.indexOf(dayKey) !== -1;
      var next = done
        ? h.completions.filter(function (d) { return d !== dayKey; })
        : h.completions.concat([dayKey]);
      return Object.assign({}, h, { completions: next });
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
    data.habits = data.habits.filter(function (h) { return h.id !== habitId; });
    commit();
  }

  /* --- budget -------------------------------------------------------- */

  // US19 Create a Budget, US20 Set a Budget Period,
  // US22 Edit or Delete a Budget (edit)
  function setBudget(amount, period) {
    data.budget = {
      amount: Number(amount),
      period: period || "monthly",
      startedAt: App.dates.today()
    };
    commit();
  }

  // US22 Edit or Delete a Budget (delete)
  function deleteBudget() {
    data.budget = null;
    commit();
  }

  /* --- expenses ------------------------------------------------------ */

  // US23 Record an Expense.
  // No category field, that is US24 and belongs to Sprint 3.
  function addExpense(fields) {
    data.expenses.unshift({
      id: id("exp"),
      amount: Number(fields.amount),
      description: String(fields.description).trim(),
      date: fields.date || App.dates.today(),
      category: fields.category || "Other",
      createdAt: Date.now()
    });
    commit();
  }

  // US25 Edit or Delete an Expense.
  function updateExpense(expenseId, changes) {
    data.expenses = data.expenses.map(function (e) {
      return e.id === expenseId ? Object.assign({}, e, changes) : e;
    });
    commit();
  }

  function deleteExpense(expenseId) {
    data.expenses = data.expenses.filter(function (e) { return e.id !== expenseId; });
    commit();
  }

  /* --- notes --------------------------------------------------------- */

  // US28 Create a Note
  function addNote(fields) {
    data.notes.unshift({
      id: id("note"),
      title: String(fields.title).trim(),
      body: (fields.body || "").trim(),
      updatedAt: Date.now()
    });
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
    data.notes = data.notes.filter(function (n) { return n.id !== noteId; });
    commit();
  }

  /* --- derived values ------------------------------------------------ */

  // US21 View Remaining Budget.
  // Spending is counted inside the current budget period only.
  function budgetSummary() {
    if (!data.budget) return null;
    var from = data.budget.period === "weekly"
      ? App.dates.weekKeys()[0]
      : App.dates.monthStart();
    var spent = data.expenses.reduce(function (sum, e) {
      return e.date >= from ? sum + e.amount : sum;
    }, 0);
    return {
      amount: data.budget.amount,
      period: data.budget.period,
      from: from,
      spent: spent,
      remaining: data.budget.amount - spent,
      ratio: data.budget.amount > 0
        ? Math.min(spent / data.budget.amount, 1)
        : 0
    };
  }

  // US17 View Habit Progress.
  // Target per week depends on the frequency chosen in US15.
  var WEEKLY_TARGET = { daily: 7, threePerWeek: 3, weekly: 1 };

  function habitProgress(habit) {
    var week = App.dates.weekKeys();
    var doneThisWeek = week.filter(function (d) {
      return habit.completions.indexOf(d) !== -1;
    }).length;
    var target = WEEKLY_TARGET[habit.frequency] || 7;

    // Streak counts back from today over consecutive completed days.
    // Only meaningful for daily habits, so it is reported as null otherwise.
    var streak = null;
    if (habit.frequency === "daily") {
      streak = 0;
      for (var i = 0; i < 400; i++) {
        if (habit.completions.indexOf(App.dates.shift(-i)) !== -1) {
          streak++;
        } else if (i > 0) {
          break;
        }
      }
    }

    return {
      doneThisWeek: doneThisWeek,
      target: target,
      ratio: Math.min(doneThisWeek / target, 1),
      met: doneThisWeek >= target,
      streak: streak,
      total: habit.completions.length
    };
  }

  // US13 View Progress Summary.
  // Only includes information from modules enabled by the user.
  function progressSummary() {
    var today = App.dates.today();
    var monthStart = App.dates.monthStart();
    var week = App.dates.weekKeys();

    var totalTasks = data.tasks.length;
    var completedTasks = data.tasks.filter(function (t) {
      return t.completed;
    }).length;

    var openTasks = totalTasks - completedTasks;
    var overdueTasks = data.tasks.filter(function (t) {
      return !t.completed && t.dueDate && t.dueDate < today;
    }).length;

    var taskStats = {
      total: totalTasks,
      completed: completedTasks,
      open: openTasks,
      overdue: overdueTasks,
      completionRate: totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0
    };

    var habitStats = null;

    if (data.modules.habits) {
      var habitCompletions = 0;
      var habitCompletionsThisWeek = 0;
      var weeklyTarget = 0;
      var habitsOnTrack = 0;

      data.habits.forEach(function (habit) {
        var completions = Array.isArray(habit.completions)
          ? habit.completions
          : [];

        habitCompletions += completions.length;

        var progress = habitProgress(habit);

        habitCompletionsThisWeek += progress.doneThisWeek;
        weeklyTarget += progress.target;

        if (progress.met) {
          habitsOnTrack++;
        }
      });

      habitStats = {
        total: data.habits.length,
        totalCompletions: habitCompletions,
        completionsThisWeek: habitCompletionsThisWeek,
        weeklyTarget: weeklyTarget,
        habitsOnTrack: habitsOnTrack,
        weeklyRate: weeklyTarget > 0
          ? Math.round((habitCompletionsThisWeek / weeklyTarget) * 100)
          : 0
      };
    }

    var expenseStats = null;

    if (data.modules.expenses) {
      var monthExpenses = data.expenses.filter(function (expense) {
        return expense.date >= monthStart && expense.date <= today;
      });

      var monthTotal = monthExpenses.reduce(function (sum, expense) {
        return sum + Number(expense.amount || 0);
      }, 0);

      var allTimeTotal = data.expenses.reduce(function (sum, expense) {
        return sum + Number(expense.amount || 0);
      }, 0);

      expenseStats = {
        countThisMonth: monthExpenses.length,
        totalThisMonth: monthTotal,
        totalAllTime: allTimeTotal
      };
    }

    return {
      tasks: taskStats,
      habits: habitStats,
      expenses: expenseStats,
      budget: data.modules.budget ? budgetSummary() : null,
      notes: data.modules.notes ? data.notes.length : null
    };
  }
    /* --- US45 Manage Stored Data -------------------------------------- */

  // Export all saved application data as a JSON backup.
  function exportData() {
    return JSON.stringify({
      app: "Personal Manager",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: data
    }, null, 2);
  }

  // Import a previously exported backup.
  // Validate the backup before replacing the user's current information.
  function importData(backup) {
    if (
      !backup ||
      backup.app !== "Personal Manager" ||
      backup.version !== 1 ||
      !backup.data ||
      typeof backup.data !== "object"
    ) {
      throw new Error("This is not a valid Personal Manager backup.");
    }

    var incoming = backup.data;

    if (
      typeof incoming.setupComplete !== "boolean" ||
      !incoming.modules ||
      typeof incoming.modules !== "object" ||
      !Array.isArray(incoming.tasks) ||
      !Array.isArray(incoming.habits) ||
      !Array.isArray(incoming.expenses) ||
      !Array.isArray(incoming.notes) ||
      (incoming.budget !== null &&
       typeof incoming.budget !== "object")
    ) {
      throw new Error("The backup file contains invalid application data.");
    }

    var next = App.storage.blank();

    Object.keys(next).forEach(function (key) {
      if (incoming[key] !== undefined) {
        next[key] = incoming[key];
      }
    });

    next.modules = Object.assign(
      App.storage.blank().modules,
      incoming.modules
    );

    data = next;
    commit();

    return true;
  }

  function reset() {
    App.storage.clear();
    data = App.storage.blank();
    commit();
  }

  return {
    get: get,
    setPreferences: setPreferences,
    exportData: exportData,
    importData: importData,
    subscribe: subscribe,
    setModules: setModules,
    setModuleEnabled: setModuleEnabled,
    addTask: addTask,
    updateTask: updateTask,
    deleteTask: deleteTask,
    setTaskComplete: setTaskComplete,
    addHabit: addHabit,
    toggleHabitDay: toggleHabitDay,
    updateHabit: updateHabit,
    deleteHabit: deleteHabit,
    setBudget: setBudget,
    deleteBudget: deleteBudget,
    addExpense: addExpense,
    updateExpense: updateExpense,
    deleteExpense: deleteExpense,
    addNote: addNote,
    updateNote: updateNote,
    deleteNote: deleteNote,
    budgetSummary: budgetSummary,
    habitProgress: habitProgress,
    progressSummary: progressSummary,
    reset: reset,
    FREQUENCY_LABELS: {
      daily: "Every day",
      threePerWeek: "3 times a week",
      weekly: "Once a week"
    }
  };
})();
