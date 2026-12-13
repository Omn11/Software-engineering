/* ===========================================================================
   views/onboarding.js                                      Sprint 1, US35
   The first screen. Nothing else is reachable until it is done.
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

(function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;

  /* Which modules exist in this build. A module whose first story is in a
     later sprint is shown but cannot be switched on, so the screen is the
     same shape in every build and only the availability changes.        */
  function moduleList() {
    return [
      { key: "tasks", name: "Tasks", blurb: "Always on", locked: true },
      { key: "habits", name: "Habits", blurb: "Track routines you want to keep." },
      { key: "budget", name: "Budget", blurb: "Set a spending limit." },
      { key: "expenses", name: "Expenses", blurb: "Record what you spend." },
      App.has("US28")
        ? { key: "notes", name: "Notes", blurb: "Keep short written notes." }
        : { key: "notes", name: "Notes", blurb: "Available in a later version.", disabled: true },
      App.has("US32")
        ? { key: "reminders", name: "Reminders", blurb: "Get reminded about tasks." }
        : { key: "reminders", name: "Reminders", blurb: "Available in a later version.", disabled: true }
    ];
  }

  // Shared with Settings (US36, US37), which shows the same switches.
  function moduleSwitches(picked, onChange) {
    var list = el("div.module-list");
    moduleList().forEach(function (m) {
      var on = m.locked ? true : (!m.disabled && !!picked[m.key]);
      list.appendChild(el("button.module" + (m.disabled ? ".is-disabled" : ""), {
        type: "button",
        disabled: m.disabled || m.locked,
        role: "switch",
        "aria-checked": String(on),
        onclick: function () {
          var next = Object.assign({}, picked);
          next[m.key] = !picked[m.key];
          onChange(next);
        }
      }, [
        el("span.module-text", {}, [
          el("span.module-name", { text: m.name }),
          el("span.module-blurb", { text: m.blurb })
        ]),
        el("span.switch" + (on ? ".is-on" : ""), {}, [el("span.knob")])
      ]));
    });
    return list;
  }

  function onboarding() {
    var picked = Object.assign({}, S.get().modules);
    var host = el("div");

    function paint() {
      ui.clear(host);
      host.appendChild(moduleSwitches(picked, function (next) {
        picked = next;
        paint();
      }));
    }
    paint();

    return el("div.pad", {}, [
      el("h1.title", { text: "Choose your modules" }),
      el("p.body", {
        text: "Pick what you want to use. Nothing you leave out will appear in the app."
      }),
      host,
      ui.button("Continue", function () { S.setModules(picked); }),
      App.has("US36")
        ? App.ui.laterNote("You can change this at any time in Settings.")
        : App.shared.later(["US36"], "Adding or removing a module later comes in a later version.")
    ]);
  }

  App.views.onboarding = onboarding;
  App.views.moduleSwitches = moduleSwitches;
})();
