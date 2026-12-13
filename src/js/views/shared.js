/* ===========================================================================
   views/shared.js
   Pieces used by more than one screen.

   Every view file adds its functions to App.views. Each one returns a DOM
   node built fresh from current state.
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

App.shared = (function () {
  var el = App.ui.el;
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

  // Default order: due date first, then priority.
  function sortByDue(list) {
    return list.slice().sort(function (a, b) {
      var ad = a.dueDate || "9999-99-99";
      var bd = b.dueDate || "9999-99-99";
      if (ad !== bd) return ad < bd ? -1 : 1;
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    });
  }

  function meter(ratio, over) {
    return el("div.meter", {}, [
      el("div.meter-fill" + (over ? ".is-over" : ""), {
        style: "width:" + Math.round(Math.max(0, Math.min(ratio, 1)) * 100) + "%"
      })
    ]);
  }

  /* A note marking where a later sprint adds something. It only appears
     while at least one of the listed stories is still missing from this
     build, so the final build carries no such notes at all.            */
  function later(storyIds, text) {
    if (App.hasAll(storyIds)) return null;
    return App.ui.laterNote(text);
  }

  /* --------------------------------------------------------- task row ---
     Dashboard and task list. US07 completes, US08 reopens.             */
  function taskRow(task) {
    var S = App.state;
    var late = !task.completed && D.overdue(task.dueDate);
    var canToggle = !task.completed || App.has("US08");
    var rem = task.reminder;

    var box = el("button.check" + (task.completed ? ".is-done" : ""), {
      type: "button",
      disabled: !canToggle,
      "aria-label": task.completed
        ? "Reopen " + task.title
        : "Mark " + task.title + " complete",
      onclick: function (e) {
        e.stopPropagation();
        S.setTaskComplete(task.id, !task.completed);
      }
    });

    var meta = D.format(task.dueDate) + "  \u00b7  " + PRIORITY_LABEL[task.priority];

    // US53: the row that just changed plays a short confirmation.
    var fresh = S.isRecent && S.isRecent(task.id) ? ".is-fresh" : "";
    return el("div.row" + (task.completed ? ".is-muted" : "") + fresh, {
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
        el("p.row-meta" + (late ? ".is-late" : ""), { text: meta })
      ]),
      App.has("US32") && rem && rem.enabled && !rem.firedAt && !task.completed
        ? el("span.bell", { title: "Reminder " + D.formatDateTime(rem.at), text: "\u23f0" })
        : null,
      late ? el("span.badge", { text: "Overdue" }) : null
    ]);
  }

  return {
    PRIORITY_ORDER: PRIORITY_ORDER,
    PRIORITY_LABEL: PRIORITY_LABEL,
    DUE_CHOICES: DUE_CHOICES,
    resolveDue: resolveDue,
    sortByDue: sortByDue,
    meter: meter,
    later: later,
    taskRow: taskRow
  };
})();
