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
    { key: "reminders", name: "Reminders", blurb: "Get browser alerts for task reminders." }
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

  /* US37 Remove a Module.Allows users to enable or disable modules without deleting their data.*/

  function moduleSettings() {
    var modules = S.get().modules;
    var list = el("div.module-list");

    MODULE_LIST.forEach(function (m) {
      var on = m.locked ? true : !!modules[m.key];

      list.appendChild(el("button.module" + (on ? "" : ".is-disabled"), {
        type: "button",
        disabled: !!m.locked,
        "aria-pressed": String(on),
        onclick: function () {
          S.setModuleEnabled(m.key, !on);
        }
      }, [
        el("span.module-text", {}, [
          el("span.module-name", { text: m.name }),
          el("span.module-blurb", {
            text: m.locked
              ? "This module is always enabled."
              : m.blurb
          })
        ]),
        el("span.switch" + (on ? ".is-on" : ""), {}, [
          el("span.knob")
        ])
      ]));
    });

    var preferences = S.get().preferences;
    var themeSelect = el("select.input", {
      "aria-label": "Color theme",
      onchange: function () {
        S.setPreferences({ theme: themeSelect.value });
      }
    }, [
      el("option", { value: "light", text: "Light" }),
      el("option", { value: "dark", text: "Dark" })
    ]);
    themeSelect.value = preferences.theme;

    var accentSelect = el("select.input", {
      "aria-label": "Accent color",
      onchange: function () {
        S.setPreferences({ accent: accentSelect.value });
      }
    }, [
      el("option", { value: "slate", text: "Slate" }),
      el("option", { value: "blue", text: "Blue" }),
      el("option", { value: "green", text: "Green" }),
      el("option", { value: "purple", text: "Purple" }),
      el("option", { value: "coral", text: "Coral" })
    ]);
    accentSelect.value = preferences.accent;

    var appearance = el("div.card", {}, [
      ui.sectionLabel("Appearance"),
      ui.field("Theme", themeSelect),
      ui.field("Accent color", accentSelect),
      el("p.hint", { text: "Your choices are saved in this browser." })
    ]);

    var notificationStatus = el("p.body");
    function updateNotificationStatus(permission) {
      if (!window.Notification) {
        notificationStatus.textContent = "This browser does not support notifications.";
      } else if (!modules.reminders) {
        notificationStatus.textContent = "Turn on the Reminders module to receive alerts.";
      } else if (permission === "granted") {
        notificationStatus.textContent = "Notifications are allowed. Keep the app open for task alerts.";
      } else if (permission === "denied") {
        notificationStatus.textContent = "Notifications are blocked. Allow them in your browser's site settings.";
      } else {
        notificationStatus.textContent = "Allow notifications to receive task alerts.";
      }
    }

    var permission = window.Notification ? window.Notification.permission : "unsupported";
    updateNotificationStatus(permission);
    var notificationButton = ui.button(
      permission === "granted" ? "Notifications allowed" : "Allow notifications",
      function () {
        try {
          window.Notification.requestPermission().then(function (result) {
            updateNotificationStatus(result);
            notificationButton.textContent = result === "granted"
              ? "Notifications allowed"
              : "Allow notifications";
            notificationButton.disabled = result === "granted";
          }).catch(function (error) {
            console.warn("Could not request notification permission.", error);
            notificationStatus.textContent = "Could not request notification permission.";
          });
        } catch (error) {
          console.warn("Could not request notification permission.", error);
          notificationStatus.textContent = "Could not request notification permission.";
        }
      }
    );
    notificationButton.disabled = !window.Notification ||
      !modules.reminders || permission === "granted";

    var notifications = el("div.card", {}, [
      ui.sectionLabel("Task notifications"),
      notificationStatus,
      notificationButton,
      el("p.hint", {
        text: "For tasks with a due date, alerts are sent the day before and on the due date. The app must be open; alerts are not delivered while it is closed."
      })
    ]);

    return el("div.pad", {}, [
      el("h1.title", { text: "Manage modules" }),
      el("p.body", {
        text: "Turn modules on or off whenever you want. Your saved information will be kept when a module is disabled."
      }),
      appearance,
      notifications,
      list,
      storedDataSettings(),
      ui.button("Back to Home", function () {
        App.app.go("dashboard");
      })
    ]);
  }

  /* US45 Manage Stored Data */
  function storedDataSettings() {
    var section = el("div.card");

    section.appendChild(ui.sectionLabel("Manage stored data"));

    section.appendChild(el("p.body", {
      text: "Back up your information, restore a previous backup, or permanently delete your stored application data."
    }));

    // Export backup
    section.appendChild(ui.button("Export data", function () {
      try {
        var backup = S.exportData();

        var blob = new Blob([backup], {
          type: "application/json"
        });

        var url = URL.createObjectURL(blob);
        var link = el("a", {
          href: url,
          download: "personal-manager-backup-" +
                    D.today() + ".json"
        });

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 1000);

      } catch (err) {
        window.alert("Could not export your data.");
      }
    }));

    // Import backup
    var fileInput = el("input", {
      type: "file",
      accept: ".json,application/json",
      style: "display:none"
    });

    fileInput.addEventListener("change", function () {
      var file = fileInput.files[0];
      if (!file) return;

      var reader = new FileReader();

      reader.onload = function () {
        try {
          var backup = JSON.parse(reader.result);

          ui.confirmThen(
            "Importing this backup will replace your current application data. Continue?",
            function () {
              try {
                S.importData(backup);
                window.alert("Your data was successfully restored.");
                App.app.go("dashboard");
              } catch (err) {
                window.alert(err.message);
              }
            }
          );

        } catch (err) {
          window.alert("Unable to read this backup file. Please select a valid JSON backup.");
        }

        fileInput.value = "";
      };

      reader.onerror = function () {
        window.alert("Could not read the selected file.");
        fileInput.value = "";
      };

      reader.readAsText(file);
    });

    section.appendChild(fileInput);

    section.appendChild(ui.button("Import data", function () {
      fileInput.click();
    }, "ghost"));

    // Delete all stored data
    section.appendChild(ui.button("Delete all data", function () {
      ui.confirmThen(
        "WARNING: This will permanently delete all your tasks, habits, budgets, expenses and notes. This action cannot be undone. Continue?",
        function () {
          S.reset();
          window.alert("All application data has been deleted.");
        }
      );
    }, "danger"));

    return section;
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
    var node = el("div.pad");
    var controls = el("div.stack");
    var search = ui.input({ placeholder: "Search tasks by title or description", "aria-label": "Search tasks" });
    var filter = el("select.input", { "aria-label": "Filter tasks" }, [
      el("option", { value: "all", text: "All tasks" }),
      el("option", { value: "open", text: "Open tasks" }),
      el("option", { value: "completed", text: "Completed tasks" }),
      el("option", { value: "overdue", text: "Overdue tasks" })
    ]);
    var sort = el("select.input", { "aria-label": "Sort tasks" }, [
      el("option", { value: "due", text: "Sort: Due date" }),
      el("option", { value: "priority", text: "Sort: Priority" }),
      el("option", { value: "title", text: "Sort: Title A-Z" })
    ]);
    controls.appendChild(ui.field("Search", search));
    controls.appendChild(ui.field("Filter", filter));
    controls.appendChild(ui.field("Sort", sort));
    node.appendChild(controls);
    var results = el("div");
    node.appendChild(results);

    function paint() {
      ui.clear(results);
      var query = search.value.trim().toLowerCase();
      var list = d.tasks.filter(function (t) {
        var matches = (t.title + " " + (t.description || "")).toLowerCase().indexOf(query) !== -1;
        if (!matches) return false;
        if (filter.value === "open") return !t.completed;
        if (filter.value === "completed") return t.completed;
        if (filter.value === "overdue") return !t.completed && D.overdue(t.dueDate);
        return true;
      });
      list.sort(function (a, b) {
        if (sort.value === "title") return a.title.localeCompare(b.title);
        if (sort.value === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        var ad = a.dueDate || "9999-99-99", bd = b.dueDate || "9999-99-99";
        if (ad !== bd) return ad < bd ? -1 : 1;
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      });
      if (!list.length) {
        results.appendChild(ui.emptyState("No matching tasks", "Try a different search or filter."));
        return;
      }
      results.appendChild(ui.sectionLabel("Tasks (" + list.length + ")"));
      list.forEach(function (t) { results.appendChild(taskRow(t)); });
    }
    search.addEventListener("input", paint);
    filter.addEventListener("change", paint);
    sort.addEventListener("change", paint);
    paint();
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

      var reminderInput = ui.input({ type: "datetime-local", value: existing && existing.reminderAt ? existing.reminderAt : "" });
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
          priority: priority,
          reminderAt: reminderInput.value || null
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
      body.appendChild(ui.field("Reminder", reminderInput, "Optional. Keep the app open and allow notifications in Settings."));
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
      task.reminderAt ? el("p.meta", { text: "Reminder: " + new Date(task.reminderAt).toLocaleString() }) : null,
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
      node.appendChild(ui.sectionLabel("Expense history"));
      var categoryTotals = {};
      d.expenses.forEach(function (e) { categoryTotals[e.category || "Other"] = (categoryTotals[e.category || "Other"] || 0) + e.amount; });
      if (summary) {
        node.appendChild(el("div.card", {}, [
          el("p.card-strong", { text: "Budget comparison" }),
          el("p.body", { text: ui.money(summary.spent) + " spent of " + ui.money(summary.amount) + "; " + ui.money(summary.remaining) + " remaining." }),
          meter(summary.ratio, summary.remaining < 0)
        ]));
      }
      Object.keys(categoryTotals).sort().forEach(function (cat) {
        node.appendChild(el("p.meta", { text: cat + ": " + ui.money(categoryTotals[cat]) }));
      });
      if (d.expenses.length === 0) {
        node.appendChild(ui.emptyState("Nothing recorded yet", "Use the button in the corner to record what you spend."));
      } else {
        d.expenses.slice().sort(function (a,b) { return b.date.localeCompare(a.date) || b.createdAt-a.createdAt; }).forEach(function (e) {
          node.appendChild(el("div.card", {}, [
            el("div.head-row", {}, [
              el("div.row-body", {}, [
                el("p.card-strong", { text: e.description }),
                el("p.row-meta", { text: D.format(e.date) + " · " + (e.category || "Other") })
              ]),
              el("span.row-amount", { text: ui.money(e.amount) })
            ]),
            el("div.row-actions", {}, [
              el("button.link", { type: "button", text: "Edit", onclick: function () { expenseForm(e.id); } }),
              el("button.link.is-danger", { type: "button", text: "Delete", onclick: function () { ui.confirmThen("Delete this expense?", function () { S.deleteExpense(e.id); }); } })
            ])
          ]));
        });
      }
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
  function expenseForm(expenseId) {
    var existing = expenseId ? S.get().expenses.filter(function (e) { return e.id === expenseId; })[0] : null;
    ui.openSheet(existing ? "Edit expense" : "Record expense", function (body, close) {
      var amountInput = ui.input({ placeholder: "62.40", inputmode: "decimal", value: existing ? String(existing.amount) : "" });
      var whatInput = ui.input({ placeholder: "Groceries", value: existing ? existing.description : "" });
      var category = existing ? (existing.category || "Other") : "Food";
      var categoryRow = el("div");
      function paintCategory() { ui.clear(categoryRow).appendChild(ui.choiceRow([
        {label:"Food",value:"Food"},{label:"Transport",value:"Transport"},{label:"Bills",value:"Bills"},{label:"Shopping",value:"Shopping"},{label:"Health",value:"Health"},{label:"Education",value:"Education"},{label:"Other",value:"Other"}
      ], category, function (v) { category = v; paintCategory(); })); }
      paintCategory();

      var when = existing && existing.date === D.shift(-1) ? "yesterday" : "today";
      var whenRow = el("div");
      function paintWhen() {
        var choices = [
          { label: "Today", value: "today" },
          { label: "Yesterday", value: "yesterday" }
        ];
        if (existing && existing.date !== D.today() && existing.date !== D.shift(-1)) {
          choices.unshift({ label: "Keep " + D.format(existing.date), value: "keep" });
        }
        ui.clear(whenRow).appendChild(ui.choiceRow(choices, when, function (v) { when = v; paintWhen(); }));
      }
      paintWhen();

      function save() {
        var amount = Number(String(amountInput.value).replace(/[^0-9.]/g, ""));
        var what = whatInput.value.trim();
        if (!isFinite(amount) || amount <= 0) { amountInput.focus(); return; }
        if (!what) { whatInput.focus(); return; }
        var fields = { amount: amount, description: what, category: category, date: when === "keep" && existing ? existing.date : (when === "today" ? D.today() : D.shift(-1)) };
        if (existing) S.updateExpense(existing.id, fields);
        else S.addExpense(fields);
        close();
      }

      whatInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Amount", amountInput));
      body.appendChild(ui.field("What was it for?", whatInput));
      body.appendChild(ui.field("Category", categoryRow));
      body.appendChild(ui.field("When", whenRow));
      body.appendChild(ui.button(existing ? "Save changes" : "Save expense", save));
    });
  }

  /* ----------------------------------------------------------- notes ---
     US28 Create, US29 Edit, US30 Delete.                               */
  function notes() {
    var d = S.get();
    var node = el("div.pad");
    var search = ui.input({ placeholder: "Search notes by title or content", "aria-label": "Search notes" });
    var results = el("div");
    node.appendChild(ui.field("Search notes", search));
    node.appendChild(results);
    function paint() {
      ui.clear(results);
      var q = search.value.trim().toLowerCase();
      var matches = d.notes.filter(function (n) { return (n.title + " " + (n.body || "")).toLowerCase().indexOf(q) !== -1; });
      if (!matches.length) {
        results.appendChild(ui.emptyState(d.notes.length ? "No matching notes" : "No notes yet", d.notes.length ? "Try another search term." : "Use the button in the corner to write the first one."));
        return;
      }
      matches.forEach(function (n) {
        results.appendChild(el("div.card.is-clickable", {
          role: "button", tabindex: "0", onclick: function () { noteForm(n.id); },
          onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); noteForm(n.id); } }
        }, [el("p.card-strong", { text: n.title }), n.body ? el("p.note-body", { text: n.body }) : null]));
      });
    }
    search.addEventListener("input", paint);
    paint();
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

    /* -------------------------------------------------------- progress ---
     US13 View Progress Summary.
     Displays a summary of activity across enabled modules.              */
  function progressSummary() {
    var stats = S.progressSummary();
    var d = S.get();
    var node = el("div.pad");

    node.appendChild(el("p.body", {
      text: "Here's an overview of your activity and progress."
    }));

    /* ------------------------------ task progress ------------------ */

    node.appendChild(ui.sectionLabel("Task progress"));

    node.appendChild(el("div.card", {}, [
      el("p.amount", {
        text: stats.tasks.completionRate + "%"
      }),
      el("p.meta", {
        text: "Overall task completion"
      }),
      meter(stats.tasks.completionRate / 100, false),
      el("p.body", {
        text: stats.tasks.completed + " completed out of " +
              stats.tasks.total + " tasks."
      }),
      el("p.meta", {
        text: stats.tasks.open + " open  ·  " +
              stats.tasks.overdue + " overdue"
      })
    ]));

    /* ------------------------------ habit progress ----------------- */

    if (stats.habits) {
      node.appendChild(ui.sectionLabel("Habit progress"));

      node.appendChild(el("div.card", {}, [
        el("p.amount", {
          text: stats.habits.completionsThisWeek + " / " +
                stats.habits.weeklyTarget
        }),
        el("p.meta", {
          text: "Habit completions this week"
        }),
        meter(stats.habits.weeklyRate / 100, false),
        el("p.body", {
          text: stats.habits.habitsOnTrack + " of " +
                stats.habits.total + " habits met their weekly target."
        }),
        el("p.meta", {
          text: stats.habits.totalCompletions +
                " total habit completions recorded."
        })
      ]));
    }

    /* ------------------------------ expense progress --------------- */

    if (stats.expenses) {
      node.appendChild(ui.sectionLabel("Expense activity"));

      node.appendChild(el("div.card", {}, [
        el("p.amount", {
          text: ui.money(stats.expenses.totalThisMonth)
        }),
        el("p.meta", {
          text: "Spent this month"
        }),
        el("p.body", {
          text: stats.expenses.countThisMonth +
                " expenses recorded this month."
        }),
        el("p.meta", {
          text: "All-time recorded spending: " +
                ui.money(stats.expenses.totalAllTime)
        })
      ]));
    }

    /* ------------------------------ budget progress ---------------- */

    if (stats.budget) {
      node.appendChild(ui.sectionLabel("Budget overview"));

      if (stats.budget) {
        node.appendChild(el("div.card", {}, [
          el("p.meta", {
            text: stats.budget.period === "weekly"
              ? "Weekly budget"
              : "Monthly budget"
          }),
          el("p.amount" +
             (stats.budget.remaining < 0 ? ".is-over" : ""), {
            text: ui.money(stats.budget.remaining) + " remaining"
          }),
          meter(stats.budget.ratio, stats.budget.remaining < 0),
          el("p.body", {
            text: ui.money(stats.budget.spent) + " spent of " +
                  ui.money(stats.budget.amount) + "."
          })
        ]));
      }
    }

    /* ------------------------------ notes -------------------------- */

    if (stats.notes !== null) {
      node.appendChild(ui.sectionLabel("Notes"));

      node.appendChild(el("div.card", {}, [
        el("p.amount", {
          text: String(stats.notes)
        }),
        el("p.meta", {
          text: stats.notes === 1 ? "Note saved" : "Notes saved"
        })
      ]));
    }

    /* ------------------------------ no activity -------------------- */

    var hasActivity =
      stats.tasks.total > 0 ||
      (stats.habits && stats.habits.totalCompletions > 0) ||
      (stats.expenses && stats.expenses.countThisMonth > 0) ||
      (stats.notes !== null && stats.notes > 0);

    if (!hasActivity) {
      node.appendChild(ui.emptyState(
        "Your progress starts here",
        "Complete tasks, track habits, record expenses or create notes to see your activity grow."
      ));
    }

    return node;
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
    noteForm: noteForm,
    moduleSettings: moduleSettings,
    storedDataSettings: storedDataSettings,
    progressSummary: progressSummary
  };
})();
