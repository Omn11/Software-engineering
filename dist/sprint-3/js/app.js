/* ===========================================================================
   app.js
   Which screen is showing, the bottom navigation built from the module
   choice, and a full redraw whenever state changes.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.app = (function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;

  var current = "dashboard";
  var openTaskId = null;
  var entering = false; // US53: true for the one redraw after changing screen

  var TABS = [
    { id: "dashboard", label: "Today", module: null },
    { id: "tasks", label: "Tasks", module: null },
    { id: "habits", label: "Habits", module: "habits" },
    { id: "money", label: "Money", module: "money" },
    { id: "notes", label: "Notes", module: "notes", story: "US28" }
  ];

  var TITLES = {
    dashboard: App.config.name, tasks: "Tasks", habits: "Habits",
    money: "Money", notes: "Notes", taskDetail: "Task", settings: "Settings"
  };

  var ADD_ACTION = {
    tasks: function () { App.views.taskForm(null); },
    habits: function () { App.views.habitForm(null); },
    money: function () {
      if (S.get().modules.expenses) App.views.expenseForm(null);
      else App.views.budgetForm();
    },
    notes: function () { App.views.noteForm(null); }
  };

  function visibleTabs() {
    var m = S.get().modules;
    return TABS.filter(function (t) {
      if (t.story && !App.has(t.story)) return false;
      if (t.module === null) return true;
      if (t.module === "money") return m.budget || m.expenses;
      return !!m[t.module];
    });
  }

  function go(screen) {
    entering = screen !== current;
    current = screen;
    if (screen !== "taskDetail") openTaskId = null;
    // US38: every visit to a module counts towards the dashboard order.
    if (screen === "tasks" || screen === "habits" || screen === "money" || screen === "notes") {
      S.recordVisit(screen);
    }
    render();
    window.scrollTo(0, 0);
  }

  function openTask(id) {
    entering = true;
    openTaskId = id;
    current = "taskDetail";
    S.recordVisit("tasks");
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
      case "settings": return App.views.settings();
      default: return App.views.dashboard();
    }
  }

  /* US52 See Connection Status. Sprint 5. Only shown while offline, and it
     says the useful thing: nothing is lost, because nothing needs a server. */
  function connectionPill() {
    if (!App.has("US52") || navigator.onLine !== false) return null;
    return el("span.conn-pill", {
      role: "status",
      title: "No internet connection. Everything still works and saves to this device."
    }, [el("span.conn-dot", { "aria-hidden": "true" }), "Offline"]);
  }

  // US56 Choose a Theme. "device" follows the phone or computer setting.
  function applyTheme() {
    if (!App.has("US56")) return;
    var t = S.get().theme;
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }

  function render() {
    var root = document.getElementById("app");
    ui.clear(root);
    var d = S.get();
    applyTheme();

    // US35 gates everything. Nothing else is reachable until it is done.
    if (!d.setupComplete) {
      root.appendChild(App.views.onboarding());
      return;
    }

    var allowed = visibleTabs().map(function (t) { return t.id; });
    var special = current === "taskDetail" || (current === "settings" && App.has("US36"));
    if (!special && allowed.indexOf(current) === -1) current = "dashboard";

    var hasSettings = App.has("US36") && !!App.views.settings;
    // US55: the screen's module colour. Set on body too, so sheets and
    // toasts, which sit outside #app, take the same colour.
    var screenKey = current === "taskDetail" ? "tasks" : current;
    root.setAttribute("data-screen", screenKey);
    document.body.setAttribute("data-screen", screenKey);
    root.appendChild(el("header.bar", {}, [
      el("h1.bar-title", { text: TITLES[current] || App.config.name }),
      connectionPill(),
      hasSettings && current !== "settings"
        ? el("button.bar-action", {
            type: "button", text: "Settings", "aria-label": "Settings",
            onclick: function () { go("settings"); }
          })
        : null
    ]));

    var main = el("main.main" + (entering && App.has("US53") ? ".is-entering" : ""), {}, [screenNode()]);
    entering = false;
    root.appendChild(main);

    var add = ADD_ACTION[current];
    if (add) {
      root.appendChild(el("button.fab", {
        type: "button", "aria-label": "Add", text: "+", onclick: add
      }));
    }

    var nav = el("nav.nav", { "aria-label": "Sections" });
    visibleTabs().forEach(function (t) {
      var active = t.id === current || (current === "taskDetail" && t.id === "tasks");
      nav.appendChild(el("button.nav-item" + (active ? ".is-active" : ""), {
        type: "button",
        "data-tab": t.id,
        "aria-current": active ? "page" : null,
        text: t.label,
        onclick: function () { go(t.id); }
      }));
    });
    root.appendChild(nav);
  }

  /* US51 Use the Application Offline. Sprint 4.
     Sprint 3 testing found that a hosted copy could not be reloaded with
     no connection (test T3). The service worker in sw.js keeps a copy of
     every file on the device, so the page opens offline as well. Service
     workers only run over http or https, so a copy opened from a file
     skips this, and it does not need it: the files are already local.    */
  function registerOffline() {
    if (!App.has("US51") || !("serviceWorker" in navigator)) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    navigator.serviceWorker.register("sw.js").catch(function (err) {
      console.warn("Offline support could not be set up.", err);
    });
  }

  function watchConnection() {
    if (!App.has("US52")) return;
    window.addEventListener("offline", function () {
      render();
      ui.toast("You're offline", "Everything still works and saves to this device.", 5000);
    });
    window.addEventListener("online", function () {
      render();
      ui.toast("Back online", "Nothing needed syncing. Your data never left this device.", 4000);
    });
  }

  function start() {
    S.subscribe(render);
    render();
    if (App.reminders) App.reminders.start();
    registerOffline();
    watchConnection();
  }

  return { start: start, go: go, openTask: openTask, render: render, visibleTabs: visibleTabs };
})();

document.addEventListener("DOMContentLoaded", function () {
  App.app.start();
});
