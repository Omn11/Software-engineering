/* ===========================================================================
   views.js
   One function per screen. Each returns a DOM node and reads state fresh,
   so re-rendering is always a full rebuild of the current screen. That is
   fast enough at this data size and removes a whole category of bugs.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.views = (function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;
  var D = App.dates;

  var PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  var PRIORITY_LABEL = { high: "High", medium: "Medium", low: "Low" };

  var DUE_CHOICES = [
    { label: "None", value: "none" },
    { label: "Today", value: "today" },
    { label: "Tomorrow", value: "tomorrow" },
    { label: "Next week", value: "week" }
  ];

  function resolveDue(choice) {
    if (choice === "today") return D.today();
    if (choice === "tomorrow") return D.shift(1);
    if (choice === "week") return D.shift(7);
    return null;
  }

  function sortTasks(list) {
    return list.slice().sort(function (a, b) {
      var ad = a.dueDate || "9999-99-99";
      var bd = b.dueDate || "9999-99-99";
      if (ad !== bd) return ad < bd ? -1 : 1;
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    });
  }

  /* ------------------------------------------------------- task row ---
     Shared by the dashboard and the task list.                         */
  function taskRow(task) {
    var late = !task.completed && D.overdue(task.dueDate);

    var box = el("button.check" + (task.completed ? ".is-done" : ""), {
      type: "button",
      "aria-label": task.completed
        ? "Reopen " + task.title
        : "Mark " + task.title + " complete",
      onclick: function (e) {
        e.stopPropagation();
        // US07 when completing, US08 when reopening.
        S.setTaskComplete(task.id, !task.completed);
      }
    });

    return el("div.row" + (task.completed ? ".is-muted" : ""), {
      role: "button",
      tabindex: "0",
      onclick: function () { App.app.openTask(task.id); },
      onkeydown: function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          App.app.openTask(task.id);
        }
      }
    }, [
      box,
      el("div.row-body", {}, [
        el("p.row-title", { text: task.title }),
        el("p.row-meta" + (late ? ".is-late" : ""), {
          text: D.format(task.dueDate) + "  \u00b7  " + PRIORITY_LABEL[task.priority]
        })
      ]),
      late ? el("span.badge", { text: "Overdue" }) : null
    ]);
  }

  /* ----------------------------------------------------- onboarding ---
     US35 Select Modules.                                               */
  var MODULE_LIST = [
    { key: "tasks", name: "Tasks", blurb: "Always on", locked: true },
    { key: "habits", name: "Habits", blurb: "Track routines you want to keep." },
    { key: "budget", name: "Budget", blurb: "Set a spending limit." },
    { key: "expenses", name: "Expenses", blurb: "Record what you spend." },
    { key: "notes", name: "Notes", blurb: "Keep short written notes." },
    { key: "reminders", name: "Reminders", blurb: "Available in a later version.", disabled: true }
  ];

  function onboarding() {
    var picked = Object.assign({}, S.get().modules);

    var list = el("div.module-list");

    function paint() {
      ui.clear(list);
      MODULE_LIST.forEach(function (m) {
        var on = m.locked ? true : !!picked[m.key];
        list.appendChild(el("button.module" + (m.disabled ? ".is-disabled" : ""), {
          type: "button",
          disabled: m.disabled || m.locked,
          "aria-pressed": String(on),
          onclick: function () {
            picked[m.key] = !picked[m.key];
            paint();
          }
        }, [
          el("span.module-text", {}, [
            el("span.module-name", { text: m.name }),
            el("span.module-blurb", { text: m.blurb })
          ]),
          el("span.switch" + (on ? ".is-on" : ""), {}, [el("span.knob")])
        ]));
      });
    }
    paint();

    return el("div.pad", {}, [
      el("h1.title", { text: "Choose your modules" }),
      el("p.body", { text: "Pick what you want to use. Nothing you leave out will appear in the app." }),
      list,
      ui.button("Continue", function () { S.setModules(picked); }),
      ui.laterNote("Adding or removing a module later comes in a later version.")
    ]);
  }

  /* ------------------------------------------------------- dashboard ---
     US10 View Dashboard, US11 View Important Tasks,
     US12 View Today's Activities.                                      */
  function dashboard() {
    var d = S.get();
    var today = D.today();
    var horizon = D.shift(7);

    var important = sortTasks(d.tasks.filter(function (t) {
      if (t.completed) return false;
      if (t.priority === "high") return true;
      if (!t.dueDate) return false;
      return t.dueDate <= horizon;
    })).slice(0, 6);

    var node = el("div.pad", {}, [
      el("div.head-row", {}, [
        el("h1.title", { text: "Today" }),
        el("span.meta", {
          text: d.tasks.filter(function (t) { return !t.completed; }).length + " open"
        })
      ])
    ]);

    /* US12: everything happening today, across the selected modules. */
    var todayTasks = d.tasks.filter(function (t) {
      return !t.completed && t.dueDate === today;
    });
    var todayHabits = d.modules.habits
      ? d.habits.filter(function (h) { return h.completions.indexOf(today) === -1; })
      : [];

    node.appendChild(ui.sectionLabel("Today's activities"));
    if (todayTasks.length === 0 && todayHabits.length === 0) {
      node.appendChild(el("p.body", { text: "Nothing is scheduled for today." }));
    } else {
      var strip = el("div.today-strip");
      if (todayTasks.length) {
        strip.appendChild(el("div.chip", {
          text: todayTasks.length + (todayTasks.length === 1 ? " task due" : " tasks due")
        }));
      }
      if (todayHabits.length) {
        strip.appendChild(el("div.chip", {
          text: todayHabits.length + (todayHabits.length === 1 ? " habit left" : " habits left")
        }));
      }
      node.appendChild(strip);
      todayHabits.slice(0, 3).forEach(function (h) {
        node.appendChild(el("div.row", {}, [
          el("button.check", {
            type: "button",
            "aria-label": "Mark " + h.name + " done today",
            onclick: function () { S.toggleHabitDay(h.id, today); }
          }),
          el("div.row-body", {}, [
            el("p.row-title", { text: h.name }),
            el("p.row-meta", { text: S.FREQUENCY_LABELS[h.frequency] })
          ])
        ]));
      });
    }

    /* US21 on the dashboard: how much of the budget is left. */
    var summary = d.modules.budget ? S.budgetSummary() : null;
    if (summary) {
      node.appendChild(ui.sectionLabel("Budget"));
      node.appendChild(el("div.card", {}, [
        el("div.head-row", {}, [
          el("span.card-strong", { text: ui.money(summary.remaining) + " left" }),
          el("span.meta", { text: "of " + ui.money(summary.amount) })
        ]),
        meter(summary.ratio, summary.remaining < 0)
      ]));
    }

    /* US11 */
    node.appendChild(ui.sectionLabel("Important and upcoming"));
    if (important.length === 0) {
      node.appendChild(ui.emptyState(
        "Nothing needs you right now",
        "Tasks that are high priority, due soon, or overdue show up here."
      ));
    } else {
      important.forEach(function (t) { node.appendChild(taskRow(t)); });
    }

    node.appendChild(ui.button("Add a task", function () { taskForm(null); }));
    return node;
  }

  function meter(ratio, over) {
    return el("div.meter", {}, [
      el("div.meter-fill" + (over ? ".is-over" : ""), {
        style: "width:" + Math.round(Math.max(0, Math.min(ratio, 1)) * 100) + "%"
      })
    ]);
  }

  /* ----------------------------------------------------------- tasks ---
     US07, US08, US09, and the way into US04.                           */
  function tasks() {
    var d = S.get();
    var sorted = sortTasks(d.tasks);
    var late = sorted.filter(function (t) { return !t.completed && D.overdue(t.dueDate); });
    var open = sorted.filter(function (t) { return !t.completed && !D.overdue(t.dueDate); });
    var done = sorted.filter(function (t) { return t.completed; });

    var node = el("div.pad");

    if (d.tasks.length === 0) {
      node.appendChild(ui.emptyState(
        "No tasks yet",
        "Use the button in the corner to add the first one. A title is all you need."
      ));
      return node;
    }

    // US09 Overdue Task Identification: overdue work is grouped at the top
    // so it cannot be missed, not just badged in place.
    if (late.length) {
      node.appendChild(ui.sectionLabel("Overdue (" + late.length + ")"));
      late.forEach(function (t) { node.appendChild(taskRow(t)); });
    }

    node.appendChild(ui.sectionLabel("Open"));
    if (open.length === 0) {
      node.appendChild(el("p.body", { text: "Nothing else is open." }));
    } else {
      open.forEach(function (t) { node.appendChild(taskRow(t)); });
    }

    if (done.length) {
      node.appendChild(ui.sectionLabel("Completed"));
      done.forEach(function (t) { node.appendChild(taskRow(t)); });
    }

    node.appendChild(ui.laterNote(
      "Searching, filtering and sorting the list come in a later version."
    ));
    return node;
  }

  /* US01, US02, US05, US06 when creating. US03 when editing. */
  function taskForm(taskId) {
    var existing = taskId
      ? S.get().tasks.filter(function (t) { return t.id === taskId; })[0]
      : null;

    ui.openSheet(existing ? "Edit task" : "New task", function (body, close) {
      var titleInput = ui.input({
        placeholder: "What needs doing?",
        value: existing ? existing.title : ""
      });
      var descInput = ui.textarea({
        placeholder: "Anything you want to remember about it",
        value: existing ? existing.description : ""
      });

      var priority = existing ? existing.priority : "medium";
      var priorityRow = el("div");
      function paintPriority() {
        ui.clear(priorityRow).appendChild(ui.choiceRow([
          { label: "Low", value: "low" },
          { label: "Medium", value: "medium" },
          { label: "High", value: "high" }
        ], priority, function (v) { priority = v; paintPriority(); }));
      }
      paintPriority();

      var due = "none";
      if (existing && existing.dueDate) due = "keep";
      var dueRow = el("div");
      function paintDue() {
        var opts = DUE_CHOICES.slice();
        if (existing && existing.dueDate) {
          opts.unshift({ label: "Keep " + D.format(existing.dueDate), value: "keep" });
        }
        ui.clear(dueRow).appendChild(
          ui.choiceRow(opts, due, function (v) { due = v; paintDue(); })
        );
      }
      paintDue();

      function save() {
        var title = titleInput.value.trim();
        if (!title) { titleInput.focus(); return; }
        var fields = {
          title: title,
          description: descInput.value.trim(),
          priority: priority
        };
        if (existing) {
          if (due !== "keep") fields.dueDate = resolveDue(due);
          S.updateTask(existing.id, fields);
        } else {
          fields.dueDate = resolveDue(due);
          S.addTask(fields);
        }
        close();
      }

      titleInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Title", titleInput));
      body.appendChild(ui.field("Description", descInput, "Optional."));
      body.appendChild(ui.field("Priority", priorityRow));
      body.appendChild(ui.field("Due date", dueRow));
      body.appendChild(ui.button(existing ? "Save changes" : "Save task", save));
    });
  }

  /* US04 View Task Details, with US03 and US07 or US08 available. */
  function taskDetail(taskId) {
    var task = S.get().tasks.filter(function (t) { return t.id === taskId; })[0];
    if (!task) {
      return el("div.pad", {}, [
        ui.emptyState("Task not found", "It may have been deleted.")
      ]);
    }

    return el("div.pad", {}, [
      ui.button("Back", function () { App.app.go("tasks"); }, "ghost"),
      el("h1.title", { text: task.title }),
      el("div.pill-row", {}, [
        el("span.pill", { text: PRIORITY_LABEL[task.priority] + " priority" }),
        el("span.pill", { text: D.format(task.dueDate) }),
        task.completed ? el("span.pill.is-strong", { text: "Complete" }) : null,
        !task.completed && D.overdue(task.dueDate)
          ? el("span.pill.is-late", { text: "Overdue" })
          : null
      ]),
      ui.sectionLabel("Description"),
      el("p.body", {
        text: task.description ? task.description : "No description was added."
      }),
      el("div.stack", {}, [
        ui.button(
          task.completed ? "Reopen task" : "Mark complete",
          function () { S.setTaskComplete(task.id, !task.completed); }
        ),
        ui.button("Edit", function () { taskForm(task.id); }, "ghost"),
        ui.button("Delete", function () {
          ui.confirmThen("Delete this task? This cannot be undone.", function () {
            S.deleteTask(task.id);
            App.app.go("tasks");
          });
        }, "danger")
      ])
    ]);
  }

  /* ---------------------------------------------------------- habits ---
     US16 Complete a Habit, US17 View Habit Progress,
     US18 Edit or Remove a Habit.                                       */
  function habits() {
    var d = S.get();
    var node = el("div.pad");

    if (d.habits.length === 0) {
      node.appendChild(ui.emptyState(
        "No habits yet",
        "Add something you want to do regularly, then tick off each day you manage it."
      ));
      return node;
    }

    var week = D.weekKeys();
    var today = D.today();

    d.habits.forEach(function (h) {
      var p = S.habitProgress(h);

      var strip = el("div.week");
      week.forEach(function (dayKey, i) {
        var done = h.completions.indexOf(dayKey) !== -1;
        var future = dayKey > today;
        strip.appendChild(el("div.week-day", {}, [
          el("button.dot" + (done ? ".is-on" : "") +
             (dayKey === today && !done ? ".is-today" : ""), {
            type: "button",
            disabled: future,
            "aria-label": h.name + " on " + D.format(dayKey),
            "aria-pressed": String(done),
            onclick: function () { S.toggleHabitDay(h.id, dayKey); }
          }),
          el("span.week-label", { text: D.WEEK_LABELS[i] })
        ]));
      });

      node.appendChild(el("div.card", {}, [
        el("div.head-row", {}, [
          el("span.card-strong", { text: h.name }),
          el("button.link", {
            type: "button",
            text: "Edit",
            onclick: function () { habitForm(h.id); }
          })
        ]),
        el("p.meta", { text: S.FREQUENCY_LABELS[h.frequency] }),
        strip,
        // US17
        meter(p.ratio, false),
        el("p.meta", {
          text: p.doneThisWeek + " of " + p.target + " this week" +
                (p.met ? "  \u00b7  target met" : "") +
                (p.streak !== null && p.streak > 1
                  ? "  \u00b7  " + p.streak + " day streak"
                  : "")
        })
      ]));
    });

    return node;
  }

  /* US14 Create a Habit, US15 Set Habit Frequency, US18 edit and remove. */
  function habitForm(habitId) {
    var existing = habitId
      ? S.get().habits.filter(function (h) { return h.id === habitId; })[0]
      : null;

    ui.openSheet(existing ? "Edit habit" : "New habit", function (body, close) {
      var nameInput = ui.input({
        placeholder: "Read 20 minutes",
        value: existing ? existing.name : ""
      });

      var freq = existing ? existing.frequency : "daily";
      var freqRow = el("div");
      function paintFreq() {
        ui.clear(freqRow).appendChild(ui.choiceRow([
          { label: "Daily", value: "daily" },
          { label: "3 a week", value: "threePerWeek" },
          { label: "Weekly", value: "weekly" }
        ], freq, function (v) { freq = v; paintFreq(); }));
      }
      paintFreq();

      function save() {
        var name = nameInput.value.trim();
        if (!name) { nameInput.focus(); return; }
        if (existing) {
          S.updateHabit(existing.id, { name: name, frequency: freq });
        } else {
          S.addHabit(name, freq);
        }
        close();
      }

      nameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Habit name", nameInput));
      body.appendChild(ui.field("How often", freqRow));
      body.appendChild(ui.button(existing ? "Save changes" : "Save habit", save));

      if (existing) {
        body.appendChild(ui.button("Remove habit", function () {
          ui.confirmThen(
            "Remove this habit? Its history will be deleted too.",
            function () { S.deleteHabit(existing.id); close(); }
          );
        }, "danger"));
      }
    });
  }

  /* ----------------------------------------------------------- money ---
     US19 to US23.                                                      */
  function money() {
    var d = S.get();
    var node = el("div.pad");

    if (d.modules.budget) {
      node.appendChild(ui.sectionLabel("Budget"));
      var summary = S.budgetSummary();
      if (!summary) {
        node.appendChild(el("div.card", {}, [
          el("p.body", { text: "No budget set yet." }),
          ui.button("Set a budget", function () { budgetForm(); })
        ]));
      } else {
        node.appendChild(el("div.card", {}, [
          el("p.meta", {
            text: summary.period === "weekly" ? "Weekly budget" : "Monthly budget"
          }),
          el("p.amount" + (summary.remaining < 0 ? ".is-over" : ""), {
            text: ui.money(summary.remaining) + " left"
          }),
          meter(summary.ratio, summary.remaining < 0),
          el("p.meta", {
            text: ui.money(summary.spent) + " spent of " +
                  ui.money(summary.amount) + " since " + D.format(summary.from)
          }),
          el("div.row-actions", {}, [
            el("button.link", {
              type: "button", text: "Edit",
              onclick: function () { budgetForm(); }
            }),
            el("button.link.is-danger", {
              type: "button", text: "Delete",
              onclick: function () {
                ui.confirmThen("Delete this budget?", function () { S.deleteBudget(); });
              }
            })
          ])
        ]));
      }
    }

    if (d.modules.expenses) {
      node.appendChild(ui.sectionLabel("Recorded expenses"));
      if (d.expenses.length === 0) {
        node.appendChild(ui.emptyState(
          "Nothing recorded yet",
          "Use the button in the corner to record what you spend."
        ));
      } else {
        d.expenses.slice(0, 20).forEach(function (e) {
          node.appendChild(el("div.row", {}, [
            el("div.row-body", {}, [
              el("p.row-title", { text: e.description }),
              el("p.row-meta", { text: D.format(e.date) })
            ]),
            el("span.row-amount", { text: ui.money(e.amount) })
          ]));
        });
      }
      node.appendChild(ui.laterNote(
        "Spending categories, editing an expense and a full history come in a later version."
      ));
    }

    return node;
  }

  /* US19 Create a Budget, US20 Set a Budget Period, US22 edit. */
  function budgetForm() {
    var existing = S.get().budget;

    ui.openSheet(existing ? "Edit budget" : "Set a budget", function (body, close) {
      var amountInput = ui.input({
        placeholder: "900.00",
        inputmode: "decimal",
        value: existing ? String(existing.amount) : ""
      });

      var period = existing ? existing.period : "monthly";
      var periodRow = el("div");
      function paintPeriod() {
        ui.clear(periodRow).appendChild(ui.choiceRow([
          { label: "Weekly", value: "weekly" },
          { label: "Monthly", value: "monthly" }
        ], period, function (v) { period = v; paintPeriod(); }));
      }
      paintPeriod();

      function save() {
        var amount = Number(String(amountInput.value).replace(/[^0-9.]/g, ""));
        if (!isFinite(amount) || amount <= 0) { amountInput.focus(); return; }
        S.setBudget(amount, period);
        close();
      }

      amountInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Amount", amountInput));
      body.appendChild(ui.field("Period", periodRow));
      body.appendChild(ui.button("Save budget", save));
    });
  }

  /* US23 Record an Expense. */
  function expenseForm() {
    ui.openSheet("Record expense", function (body, close) {
      var amountInput = ui.input({ placeholder: "62.40", inputmode: "decimal" });
      var whatInput = ui.input({ placeholder: "Groceries" });

      var when = "today";
      var whenRow = el("div");
      function paintWhen() {
        ui.clear(whenRow).appendChild(ui.choiceRow([
          { label: "Today", value: "today" },
          { label: "Yesterday", value: "yesterday" }
        ], when, function (v) { when = v; paintWhen(); }));
      }
      paintWhen();

      function save() {
        var amount = Number(String(amountInput.value).replace(/[^0-9.]/g, ""));
        var what = whatInput.value.trim();
        if (!isFinite(amount) || amount <= 0) { amountInput.focus(); return; }
        if (!what) { whatInput.focus(); return; }
        S.addExpense({
          amount: amount,
          description: what,
          date: when === "today" ? D.today() : D.shift(-1)
        });
        close();
      }

      whatInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Amount", amountInput));
      body.appendChild(ui.field("What was it for?", whatInput));
      body.appendChild(ui.field("When", whenRow, "Picking any date comes in a later version."));
      body.appendChild(ui.button("Save expense", save));
    });
  }

  /* ----------------------------------------------------------- notes ---
     US28 Create, US29 Edit, US30 Delete.                               */
  function notes() {
    var d = S.get();
    var node = el("div.pad");

    if (d.notes.length === 0) {
      node.appendChild(ui.emptyState(
        "No notes yet",
        "Use the button in the corner to write the first one."
      ));
      return node;
    }

    d.notes.forEach(function (n) {
      node.appendChild(el("div.card.is-clickable", {
        role: "button",
        tabindex: "0",
        onclick: function () { noteForm(n.id); },
        onkeydown: function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            noteForm(n.id);
          }
        }
      }, [
        el("p.card-strong", { text: n.title }),
        n.body ? el("p.note-body", { text: n.body }) : null
      ]));
    });

    node.appendChild(ui.laterNote("Searching notes comes in a later version."));
    return node;
  }

  function noteForm(noteId) {
    var existing = noteId
      ? S.get().notes.filter(function (n) { return n.id === noteId; })[0]
      : null;

    ui.openSheet(existing ? "Edit note" : "New note", function (body, close) {
      var titleInput = ui.input({
        placeholder: "Title",
        value: existing ? existing.title : ""
      });
      var bodyInput = ui.textarea({
        placeholder: "Write anything you want to keep.",
        value: existing ? existing.body : ""
      });

      function save() {
        var title = titleInput.value.trim();
        if (!title) { titleInput.focus(); return; }
        if (existing) {
          S.updateNote(existing.id, { title: title, body: bodyInput.value.trim() });
        } else {
          S.addNote({ title: title, body: bodyInput.value.trim() });
        }
        close();
      }

      body.appendChild(ui.field("Title", titleInput));
      body.appendChild(ui.field("Note", bodyInput));
      body.appendChild(ui.button(existing ? "Save changes" : "Save note", save));

      if (existing) {
        body.appendChild(ui.button("Delete note", function () {
          ui.confirmThen("Delete this note?", function () {
            S.deleteNote(existing.id);
            close();
          });
        }, "danger"));
      }
    });
  }

  return {
    onboarding: onboarding,
    dashboard: dashboard,
    tasks: tasks,
    taskDetail: taskDetail,
    taskForm: taskForm,
    habits: habits,
    habitForm: habitForm,
    money: money,
    budgetForm: budgetForm,
    expenseForm: expenseForm,
    notes: notes,
    noteForm: noteForm
  };
})();
