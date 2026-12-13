/* ===========================================================================
   views/tasks.js
   US01 to US07                                   Sprint 1
   US08 Reopen, US09 Overdue                      Sprint 2
   US32 Set Reminder, US34 Edit Reminder          Sprint 3
   US39 Search, US40 Filter, US41 Sort            Sprint 3
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

(function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;
  var D = App.dates;
  var sh = App.shared;

  /* List controls. Kept in memory, not saved: a search should not still be
     applied the next time the user opens the application.               */
  var query = { text: "", status: "all", priority: "all", sort: "due" };

  var STATUS = [
    { label: "All", value: "all" }, { label: "Open", value: "open" },
    { label: "Overdue", value: "overdue" }, { label: "Done", value: "done" }
  ];
  var PRIORITY = [
    { label: "Any", value: "all" }, { label: "High", value: "high" },
    { label: "Medium", value: "medium" }, { label: "Low", value: "low" }
  ];
  var SORTS = [
    { label: "Due date", value: "due" }, { label: "Priority", value: "priority" },
    { label: "Newest", value: "newest" }, { label: "A to Z", value: "title" }
  ];

  // US39 Search Tasks: matches title or description, ignoring case.
  function matchesText(t, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return t.title.toLowerCase().indexOf(q) !== -1 ||
           (t.description || "").toLowerCase().indexOf(q) !== -1;
  }

  // US40 Filter Tasks
  function matchesFilters(t) {
    if (query.status === "open" && t.completed) return false;
    if (query.status === "done" && !t.completed) return false;
    if (query.status === "overdue" && (t.completed || !D.overdue(t.dueDate))) return false;
    if (query.priority !== "all" && t.priority !== query.priority) return false;
    return true;
  }

  // US41 Sort Tasks
  function sortTasks(list) {
    var by = query.sort;
    if (by === "due" || !App.has("US41")) return sh.sortByDue(list);
    return list.slice().sort(function (a, b) {
      if (by === "priority") {
        var p = sh.PRIORITY_ORDER[a.priority] - sh.PRIORITY_ORDER[b.priority];
        if (p) return p;
        return (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1;
      }
      if (by === "newest") return b.createdAt - a.createdAt;
      return a.title.localeCompare(b.title);
    });
  }

  function isDefaultView() {
    return !query.text && query.status === "all" &&
           query.priority === "all" && query.sort === "due";
  }

  /* ------------------------------------------------------ the list --- */

  // The grouped view from Sprint 2: overdue first (US09), then open, then
  // completed. Used whenever no search, filter or sort is applied.
  function groupedList(host, tasks) {
    var sorted = sh.sortByDue(tasks);
    var late = App.has("US09")
      ? sorted.filter(function (t) { return !t.completed && D.overdue(t.dueDate); })
      : [];
    var open = sorted.filter(function (t) { return !t.completed && late.indexOf(t) === -1; });
    var done = sorted.filter(function (t) { return t.completed; });

    if (late.length) {
      host.appendChild(ui.sectionLabel("Overdue (" + late.length + ")"));
      late.forEach(function (t) { host.appendChild(sh.taskRow(t)); });
    }
    host.appendChild(ui.sectionLabel("Open"));
    if (!open.length) host.appendChild(el("p.body", { text: "Nothing else is open." }));
    open.forEach(function (t) { host.appendChild(sh.taskRow(t)); });
    if (done.length) {
      host.appendChild(ui.sectionLabel("Completed"));
      done.forEach(function (t) { host.appendChild(sh.taskRow(t)); });
    }
  }

  function filteredList(host, tasks) {
    var results = sortTasks(tasks.filter(function (t) {
      return matchesText(t, query.text) && matchesFilters(t);
    }));
    host.appendChild(el("p.meta.result-count", {
      text: results.length + (results.length === 1 ? " task" : " tasks")
    }));
    if (!results.length) {
      host.appendChild(ui.emptyState("No matching tasks", "Try a different search or filter."));
      return;
    }
    results.forEach(function (t) { host.appendChild(sh.taskRow(t)); });
  }

  function tasks() {
    var d = S.get();
    var node = el("div.pad");

    if (!d.tasks.length) {
      node.appendChild(ui.emptyState(
        "No tasks yet",
        "Use the button in the corner to add the first one. A title is all you need."
      ));
      return node;
    }

    var listHost = el("div");
    function paintList() {
      ui.clear(listHost);
      if (isDefaultView() || !App.has("US39")) groupedList(listHost, d.tasks);
      else filteredList(listHost, d.tasks);
    }

    // US39 to US41. Only the list repaints while typing, so the search
    // field keeps focus.
    if (App.has("US39")) {
      node.appendChild(ui.searchField("Search tasks", query.text, function (v) {
        query.text = v;
        paintList();
      }));
    }
    if (App.has("US40")) {
      var controls = el("div.controls");
      function paintControls() {
        ui.clear(controls);
        controls.appendChild(el("p.control-label", { text: "Status" }));
        controls.appendChild(ui.choiceRow(STATUS, query.status, function (v) {
          query.status = v; paintControls(); paintList();
        }));
        controls.appendChild(el("p.control-label", { text: "Priority" }));
        controls.appendChild(ui.choiceRow(PRIORITY, query.priority, function (v) {
          query.priority = v; paintControls(); paintList();
        }));
        if (App.has("US41")) {
          controls.appendChild(el("p.control-label", { text: "Sort by" }));
          controls.appendChild(ui.choiceRow(SORTS, query.sort, function (v) {
            query.sort = v; paintControls(); paintList();
          }));
        }
      }
      paintControls();
      node.appendChild(controls);
    }

    node.appendChild(listHost);
    paintList();

    var note = sh.later(["US39", "US40", "US41"],
      "Searching, filtering and sorting the list come in a later version.");
    if (note) node.appendChild(note);
    return node;
  }

  /* --------------------------------------------------- reminder field ---
     US32 and US34. Returns the control and a getter for its value.     */
  function reminderField(existing) {
    var on = !!(existing && existing.reminder);
    var value = on ? existing.reminder.at : "";
    var host = el("div");
    var input = el("input.input", { type: "datetime-local", value: value });
    input.addEventListener("change", function () { value = input.value; });

    function paint() {
      ui.clear(host);
      host.appendChild(ui.choiceRow([
        { label: "No reminder", value: "off" },
        { label: "Remind me", value: "on" }
      ], on ? "on" : "off", function (v) {
        on = v === "on";
        if (on && !value) {
          var d = new Date(Date.now() + 3600000);
          value = D.key(d) + "T" + String(d.getHours()).padStart(2, "0") + ":00";
          input.value = value;
        }
        paint();
      }));
      if (on) host.appendChild(el("div.reminder-input", {}, [input]));
    }
    paint();

    var perm = App.reminders ? App.reminders.permission() : "unsupported";
    var hint = perm === "denied" || perm === "unsupported"
      ? "Notifications are blocked, so reminders will appear inside the app while it is open."
      : "Reminders appear while the app is open in a browser tab.";

    return {
      node: ui.field("Reminder", host, hint),
      get: function () { return on && value ? value : null; }
    };
  }

  /* ------------------------------------------------------ the form --- */

  // US01, US02, US05, US06 when creating. US03 when editing.
  // US32 adds the reminder field.
  function taskForm(taskId) {
    var existing = taskId ? S.findTask(taskId) : null;
    var withReminder = App.has("US32") && S.get().modules.reminders;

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

      var due = existing && existing.dueDate ? "keep" : "none";
      var dueRow = el("div");
      function paintDue() {
        var opts = sh.DUE_CHOICES.slice();
        if (existing && existing.dueDate) {
          opts.unshift({ label: "Keep " + D.format(existing.dueDate), value: "keep" });
        }
        ui.clear(dueRow).appendChild(
          ui.choiceRow(opts, due, function (v) { due = v; paintDue(); })
        );
      }
      paintDue();

      var rem = withReminder ? reminderField(existing) : null;

      function save() {
        var title = titleInput.value.trim();
        if (!title) { titleInput.focus(); return; }
        var fields = {
          title: title,
          description: descInput.value.trim(),
          priority: priority
        };
        if (due !== "keep") fields.dueDate = sh.resolveDue(due);

        if (existing) {
          S.updateTask(existing.id, fields);
          if (rem) {
            var at = rem.get();
            var cur = existing.reminder ? existing.reminder.at : null;
            if (at !== cur) S.setReminder(existing.id, at);
          }
        } else {
          var newId = S.addTask(fields);
          if (rem && rem.get()) S.setReminder(newId, rem.get());
        }
        if (rem && rem.get() && App.reminders) App.reminders.requestPermission();
        close();
      }

      titleInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Title", titleInput));
      body.appendChild(ui.field("Description", descInput, "Optional."));
      body.appendChild(ui.field("Priority", priorityRow));
      body.appendChild(ui.field("Due date", dueRow));
      if (rem) body.appendChild(rem.node);
      body.appendChild(ui.button(existing ? "Save changes" : "Save task", save));
    });
  }

  /* ---------------------------------------------------- the detail --- */

  // US04 View Task Details, with US03, US07, US08, US34 available.
  function taskDetail(taskId) {
    var task = S.findTask(taskId);
    if (!task) {
      return el("div.pad", {}, [ui.emptyState("Task not found", "It may have been deleted.")]);
    }
    var r = task.reminder;
    var showReminder = App.has("US32") && S.get().modules.reminders;

    var actions = [];
    if (!task.completed) {
      actions.push(ui.button("Mark complete", function () { S.setTaskComplete(task.id, true); }));
    } else if (App.has("US08")) {
      actions.push(ui.button("Reopen task", function () { S.setTaskComplete(task.id, false); }));
    }
    actions.push(ui.button("Edit", function () { taskForm(task.id); }, "ghost"));
    actions.push(ui.button("Delete", function () {
      ui.removeWithUndo("Delete this task? This cannot be undone.", "Task deleted",
        function () { return S.deleteTask(task.id); },
        function () { App.app.go("tasks"); });
    }, "danger"));

    var reminderBlock = null;
    if (showReminder) {
      if (!r) {
        reminderBlock = el("p.body", { text: "No reminder is set. Use Edit to add one." });
      } else {
        // US34: switch a reminder off without losing its time.
        reminderBlock = el("div.card", {}, [
          el("p.card-strong", { text: D.formatDateTime(r.at) }),
          el("p.meta", {
            text: r.firedAt ? "Delivered."
                : r.enabled ? "Will remind you at this time."
                : "Switched off."
          }),
          App.has("US34") && !r.firedAt
            ? ui.toggle(r.enabled, "Reminder on", function (v) {
                S.setReminderEnabled(task.id, v);
              })
            : null,
          App.has("US34")
            ? el("button.link.is-danger", {
                type: "button", text: "Remove reminder",
                onclick: function () { S.setReminder(task.id, null); }
              })
            : null
        ]);
      }
    }

    return el("div.pad", {}, [
      ui.button("Back", function () { App.app.go("tasks"); }, "ghost"),
      el("h1.title", { text: task.title }),
      el("div.pill-row", {}, [
        el("span.pill", { text: sh.PRIORITY_LABEL[task.priority] + " priority" }),
        el("span.pill", { text: D.format(task.dueDate) }),
        task.completed ? el("span.pill.is-strong", { text: "Complete" }) : null,
        !task.completed && D.overdue(task.dueDate)
          ? el("span.pill.is-late", { text: "Overdue" }) : null
      ]),
      ui.sectionLabel("Description"),
      el("p.body", { text: task.description || "No description was added." }),
      showReminder ? ui.sectionLabel("Reminder") : null,
      reminderBlock,
      el("div.stack", {}, actions),
      task.completed && !App.has("US08")
        ? App.ui.laterNote("Reopening a completed task comes in a later version.")
        : null
    ]);
  }

  App.views.tasks = tasks;
  App.views.taskForm = taskForm;
  App.views.taskDetail = taskDetail;
  App.views._taskQuery = query; // exposed for the smoke test
})();
