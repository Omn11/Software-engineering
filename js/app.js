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
    taskDetail: "Task"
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

  function screenNode() {
    switch (current) {
      case "tasks": return App.views.tasks();
      case "habits": return App.views.habits();
      case "money": return App.views.money();
      case "notes": return App.views.notes();
      case "taskDetail": return App.views.taskDetail(openTaskId);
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
    if (current !== "taskDetail" && allowed.indexOf(current) === -1) {
      current = "dashboard";
    }

    root.appendChild(el("header.bar", {}, [
      el("h1.bar-title", { text: TITLES[current] || "Personal Manager" })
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

  function start() {
    S.subscribe(render);
    render();
  }

  return { start: start, go: go, openTask: openTask, render: render };
})();

document.addEventListener("DOMContentLoaded", function () {
  App.app.start();
});
