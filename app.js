/* ===========================================================================
   app.js
   Decides which screen is showing, builds the bottom navigation from the
   module choice, and redraws everything when the state changes.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.app = (function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;

  var current = "dashboard";
  var openTaskId = null;

  var TABS = [
    { id: "dashboard", label: "Today", module: null },
    { id: "tasks", label: "Tasks", module: null },
    { id: "habits", label: "Habits", module: "habits" },
    { id: "money", label: "Money", module: "money" },
    { id: "notes", label: "Notes", module: "notes" }
  ];

  var TITLES = {
    dashboard: "Personal Manager",
    tasks: "Tasks",
    habits: "Habits",
    money: "Money",
    notes: "Notes",
    taskDetail: "Task",
    progress: "Progress Summary",
    settings: "Settings"
  };

  // Which screens offer the round add button, and what it opens.
  var ADD_ACTION = {
    tasks: function () { App.views.taskForm(null); },
    habits: function () { App.views.habitForm(null); },
    money: function () { App.views.expenseForm(); },
    notes: function () { App.views.noteForm(null); }
  };

  function visibleTabs() {
    var m = S.get().modules;
    return TABS.filter(function (t) {
      if (t.module === null) return true;
      if (t.module === "money") return m.budget || m.expenses;
      return !!m[t.module];
    });
  }

  function go(screen) {
    current = screen;
    if (screen !== "taskDetail") openTaskId = null;
    render();
    window.scrollTo(0, 0);
  }

  function openTask(id) {
    openTaskId = id;
    current = "taskDetail";
    render();
    window.scrollTo(0, 0);
  }

  //US13 
  function openSettings() {
  ui.openSheet("Menu", function (body, close) {
    body.appendChild(ui.button("Progress Summary", function () {
      close();
      go("progress");
    }));

    body.appendChild(ui.button("Settings", function () {
      close();
      go("settings");
    }, "ghost"));
  });
}

  function screenNode() {
    switch (current) {
      case "tasks": return App.views.tasks();
      case "habits": return App.views.habits();
      case "money": return App.views.money();
      case "notes": return App.views.notes();
      case "progress": return App.views.progressSummary();
      case "taskDetail": return App.views.taskDetail(openTaskId);
      case "progress": return App.views.progressSummary();
      case "settings": return App.views.moduleSettings();
      default: return App.views.dashboard();
    }
  }

  function render() {
    var root = document.getElementById("app");
    ui.clear(root);

    var d = S.get();

    // US35 gates everything. Nothing else is reachable until modules are set.
    if (!d.setupComplete) {
      root.appendChild(App.views.onboarding());
      return;
    }

    // If a module was switched off, do not strand the user on its screen.
    var allowed = visibleTabs().map(function (t) { return t.id; });
    if (current !== "taskDetail" && current !== "progress" && current !== "settings" &&allowed.indexOf(current) === -1) {
      current = "dashboard";
    }

  root.appendChild(el("header.bar", {}, [
    el("div.head-row", {}, [
      el("h1.bar-title", { text: TITLES[current] || "Personal Manager" }),
      el("button.link", {
        type: "button",
        text: "Settings ⚙",
        "aria-label": "Open settings menu",
        title: "Menu",
        onclick: openSettings
      })
    ])
  ]));

    var main = el("main.main", {}, [screenNode()]);
    root.appendChild(main);

    var add = ADD_ACTION[current];
    if (add) {
      root.appendChild(el("button.fab", {
        type: "button",
        "aria-label": "Add",
        text: "+",
        onclick: add
      }));
    }

    var nav = el("nav.nav", { "aria-label": "Sections" });
    visibleTabs().forEach(function (t) {
      var active = t.id === current ||
                   (current === "taskDetail" && t.id === "tasks");
      nav.appendChild(el("button.nav-item" + (active ? ".is-active" : ""), {
        type: "button",
        "aria-current": active ? "page" : null,
        text: t.label,
        onclick: function () { go(t.id); }
      }));
    });
    root.appendChild(nav);
  }

  // US33: browser notifications are checked while this page is open.
  // There is intentionally no claim of background delivery when the page closes.
  function notifyOnce(key, title, body) {
    try {
      if (window.localStorage.getItem(key)) return;
    } catch (error) {
      console.warn("Could not check notification history.", error);
    }

    try {
      new window.Notification(title, { body: body });
    } catch (error) {
      console.warn("Could not display a browser notification.", error);
      return;
    }

    try {
      window.localStorage.setItem(key, "1");
    } catch (error) {
      console.warn("Could not save notification history.", error);
    }
  }

  function checkReminders() {
    if (!S.get().modules.reminders) return;
    if (!window.Notification || window.Notification.permission !== "granted") return;
    var now = Date.now();
    var today = App.dates.today();
    var tomorrow = App.dates.shift(1);
    var d = S.get();
    d.tasks.forEach(function (task) {
      if (task.completed) return;

      if (task.dueDate === tomorrow || task.dueDate === today) {
        var dueKind = task.dueDate === today ? "due-day" : "day-before";
        notifyOnce(
          "personal-manager:notification:v1:" + task.id + ":" +
            task.dueDate + ":" + dueKind,
          task.dueDate === today ? "Task due today" : "Task due tomorrow",
          task.title
        );
      }

      if (task.reminderAt && new Date(task.reminderAt).getTime() <= now) {
        notifyOnce(
          "personal-manager:notification:v1:" + task.id + ":" +
            task.reminderAt,
          "Task reminder",
          task.title
        );
      }
    });
  }

  function start() {
    S.subscribe(render);
    render();
    window.setInterval(checkReminders, 15000);
    checkReminders();
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) checkReminders();
    });
  }

  return { start: start, go: go, openTask: openTask, render: render };
})();

document.addEventListener("DOMContentLoaded", function () {
  App.app.start();
});
