/* ===========================================================================
   views/settings.js                                              Sprint 4
   US13 Progress Summary (also reachable from here, as specified by
        Chancellor Duncan), US36 Add Modules Later, US37 Remove Modules,
   US42 Create a User Profile, US44 Store Data on the Device,
   US45 Manage Stored Data and US46 Reset Application Data (laid out as
        Export, Import and Delete All Data, as specified by Chancellor
        Duncan), US51 Use the Application Offline
   Sprint 5: US56 Choose a Theme
   US43 Sign In and Sign Out was removed from the backlog in Sprint 4.
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

(function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;

  function kb(bytes) {
    return bytes < 1024 ? bytes + " bytes" : (bytes / 1024).toFixed(1) + " KB";
  }

  /* ---------------------------------------------------------- profile --- */
  function profileSection() {
    if (!App.has("US42")) return null;
    var p = S.get().profile;
    var nameInput = ui.input({ placeholder: "Your first name", value: p ? p.name : "" });
    var saved = el("p.meta");
    function save() {
      var v = nameInput.value.trim();
      if (!v) { nameInput.focus(); return; }
      S.setProfile(v);
    }
    nameInput.addEventListener("keydown", function (e) { if (e.key === "Enter") save(); });
    return el("section", {}, [
      ui.sectionLabel("Profile"),
      ui.field("Name", nameInput, "Used to greet you on the dashboard. Stored only on this device."),
      ui.button(p ? "Update name" : "Save name", save, "ghost"),
      saved
    ]);
  }

  /* ---------------------------------------------------------- modules --- */
  function modulesSection() {
    if (!App.has("US36")) return null;
    var host = el("div");
    function paint() {
      ui.clear(host);
      host.appendChild(App.views.moduleSwitches(S.get().modules, function (next) {
        // US37: a module whose data would vanish from view gets a warning,
        // but its records are kept so switching it back on restores them.
        S.setModules(next);
      }));
    }
    paint();
    return el("section", {}, [
      ui.sectionLabel("Modules"),
      el("p.body", {
        text: "Switching a module off hides it everywhere. Its records are kept, so switching it back on brings them back."
      }),
      host
    ]);
  }

  /* ------------------------------------------------- progress summary ---
     US13. The dashboard shows the summary too. Chancellor Duncan's
     specification places it in Settings as well, so it is here.          */
  function progressSection() {
    if (!App.has("US13") || !App.views.summaryCard) return null;
    return el("section", {}, [
      ui.sectionLabel("Progress summary"),
      el("p.body", { text: "How this week compares with last week, across your modules." }),
      ui.button("View progress summary", function () {
        ui.openSheet("Progress summary", function (body) {
          body.appendChild(App.views.summaryCard(true) || el("p.body", { text: "Nothing recorded yet." }));
        });
      }, "ghost")
    ]);
  }

  /* -------------------------------------------------------- appearance ---
     US56 Choose a Theme. Sprint 5.                                       */
  function appearanceSection() {
    if (!App.has("US56")) return null;
    return el("section", {}, [
      ui.sectionLabel("Appearance"),
      ui.choiceRow([
        { label: "Match device", value: "device" },
        { label: "Light", value: "light" },
        { label: "Dark", value: "dark" }
      ], S.get().theme || "device", function (v) { S.setTheme(v); })
    ]);
  }

  /* ------------------------------------------------------------- data --- */
  function storageSection() {
    if (!App.has("US44")) return null;
    var d = S.get();
    var info = el("p.meta", {
      text: "Size on this device: " + kb(App.storage.sizeBytes(d)) + "."
    });
    var node = el("section", {}, [
      ui.sectionLabel("Where your data lives"),
      el("p.body", {
        text: "Everything you enter is stored in this browser on this device. Nothing is sent to a server. " +
              "Another browser or another device has its own separate copy."
      }),
      info,
      offlineLine()
    ]);

    // Ask the browser not to clear this data when space runs low.
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      var status = el("p.meta");
      node.appendChild(status);
      navigator.storage.persisted().then(function (yes) {
        status.textContent = yes
          ? "The browser will keep this data even when storage is low."
          : "The browser may clear this data if the device runs low on storage.";
        if (!yes) {
          node.appendChild(ui.button("Ask the browser to keep it", function () {
            navigator.storage.persist().then(function (granted) {
              status.textContent = granted
                ? "The browser will keep this data even when storage is low."
                : "The browser declined. Keeping a backup below is the safe option.";
            });
          }, "ghost"));
        }
      }, function () {});
    }
    return node;
  }

  /* US51 Use the Application Offline. Says plainly whether this copy of
     the app will open without an internet connection.                    */
  function offlineLine() {
    if (!App.has("US51")) return null;
    var line = el("p.meta.offline-ready");
    var fromFile = location.protocol === "file:";
    if (fromFile) {
      line.textContent = "Opened from a file on this device, so it works with no internet connection.";
    } else if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      line.textContent = "Saved for offline use. This page opens even with no internet connection.";
    } else if ("serviceWorker" in navigator) {
      line.textContent = "Getting ready for offline use. Reload once while online to finish.";
    } else {
      line.textContent = "This browser cannot save the page for offline use. Your data is still stored on this device.";
    }
    return line;
  }

  /* --------------------------------------------- manage stored data ---
     US45 and US46, laid out as Chancellor Duncan specified:
     Export Data downloads a JSON backup, Import Data reads a backup file
     after the user confirms, and Delete All Data returns the app to its
     first setup. Clearing one module at a time is kept as well.          */
  function manageSection() {
    if (!App.has("US45")) return null;
    var d = S.get();
    var counts = [
      { key: "tasks", label: "Tasks", n: d.tasks.length },
      { key: "habits", label: "Habits", n: d.habits.length },
      { key: "expenses", label: "Expenses", n: d.expenses.length },
      { key: "notes", label: "Notes", n: d.notes.length },
      { key: "budget", label: "Budget", n: d.budget ? 1 : 0 }
    ];

    var table = el("div.data-table");
    counts.forEach(function (c) {
      table.appendChild(el("div.data-row", {}, [
        el("span", { text: c.label }),
        el("span.meta", { text: String(c.n) }),
        c.n
          ? el("button.link.is-danger", {
              type: "button", text: "Clear",
              onclick: function () {
                ui.confirmThen("Delete all " + c.label.toLowerCase() + "? This cannot be undone.", function () {
                  S.clearModuleData(c.key);
                });
              }
            })
          : el("span")
      ]));
    });

    var picker = el("input.visually-hidden", {
      type: "file", accept: ".json,application/json", "aria-label": "Choose a backup file"
    });
    picker.addEventListener("change", function () {
      var f = picker.files && picker.files[0];
      picker.value = "";
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { importText(String(r.result)); };
      r.onerror = function () { ui.toast("Import failed", "That file could not be read."); };
      r.readAsText(f);
    });

    return el("section", {}, [
      ui.sectionLabel("Manage stored data"),
      table,
      ui.button("Export data", exportData, "ghost"),
      ui.button("Import data", function () { picker.click(); }, "ghost"),
      picker,
      App.has("US46") ? ui.button("Delete all data", deleteAll, "danger") : null,
      el("p.hint", {
        text: "Export data saves a backup file. Import data replaces everything in the app with a backup you exported earlier."
      })
    ]);
  }

  // US45 Export Data
  function exportData() {
    var text = S.exportData();
    var name = "personal-manager-backup-" + App.dates.today() + ".json";
    try {
      var blob = new Blob([text], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = el("a", { href: url, download: name });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      ui.toast("Data exported", "Saved as " + name, 5000);
    } catch (err) {
      // Some hosted pages block downloads. Copying the text always works.
      ui.openSheet("Export data", function (body) {
        var area = ui.textarea({ readonly: true, value: text, "aria-label": "Backup text" });
        area.classList.add("backup-text");
        area.addEventListener("focus", function () { area.select(); });
        body.appendChild(el("p.body", { text: "This browser blocked the download. Copy this text and keep it somewhere safe." }));
        body.appendChild(area);
      });
    }
  }

  // US45 Import Data. Invalid files are rejected before anything changes.
  function importText(text) {
    try { S.checkBackup(text); }
    catch (err) { ui.toast("Import failed", err.message, 6000); return; }
    ui.confirmThen("Replace everything in the app with this backup? This cannot be undone.", function () {
      S.importData(text);
      ui.toast("Data imported", null, 4000);
    });
  }

  // US46 Delete All Data
  function deleteAll() {
    ui.confirmThen("Delete all data? Every task, habit, budget, expense and note on this device will be removed and the app will return to its first setup. This cannot be undone.", function () {
      S.reset();
      App.app.go("dashboard");
    });
  }

  /* ----------------------------------------------------------- screen --- */
  function settings() {
    var parts = [
      el("div.head-row", {}, [
        el("h1.title", { text: "Settings" }),
        el("button.link", { type: "button", text: "Done", onclick: function () { App.app.go("dashboard"); } })
      ]),
      profileSection(),
      appearanceSection(),
      progressSection(),
      modulesSection(),
      storageSection(),
      manageSection()
    ];
    return el("div.pad.settings", {}, parts);
  }

  App.views.settings = settings;
  App.views.importText = importText;
})();
