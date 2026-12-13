/* ===========================================================================
   views/habits.js
   US14 Create, US16 Complete                       Sprint 1
   US15 Frequency, US17 Progress, US18 Edit         Sprint 2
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

  function habits() {
    var d = S.get();
    var node = el("div.pad");

    if (!d.habits.length) {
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
             (dayKey === today && !done ? ".is-today" : "") +
             (S.isRecent && S.isRecent(h.id + ":" + dayKey) ? ".is-fresh" : ""), {
            type: "button",
            disabled: future,
            "aria-label": h.name + " on " + D.format(dayKey),
            "aria-pressed": String(done),
            onclick: function () { S.toggleHabitDay(h.id, dayKey); }
          }),
          el("span.week-label", { text: D.WEEK_LABELS[i] })
        ]));
      });

      var progressText;
      if (App.has("US17")) {
        progressText = p.doneThisWeek + " of " + p.target + " this week" +
          (p.met ? "  \u00b7  target met" : "") +
          (p.streak !== null && p.streak > 1 ? "  \u00b7  " + p.streak + " day streak" : "");
      } else {
        progressText = p.doneThisWeek + " of 7 days this week";
      }

      node.appendChild(el("div.card", {}, [
        el("div.head-row", {}, [
          el("span.card-strong", { text: h.name }),
          App.has("US18")
            ? el("button.link", {
                type: "button", text: "Edit",
                onclick: function () { habitForm(h.id); }
              })
            : null
        ]),
        App.has("US15") ? el("p.meta", { text: S.FREQUENCY_LABELS[h.frequency] }) : null,
        strip,
        App.has("US17") ? sh.meter(p.ratio, false) : null,
        el("p.meta", { text: progressText })
      ]));
    });

    var note = sh.later(["US15", "US17", "US18"],
      "Choosing how often a habit repeats, editing it, and progress against a target come in a later version.");
    if (note) node.appendChild(note);
    return node;
  }

  // US14 Create a Habit, US15 Set Habit Frequency, US18 edit and remove.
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
        if (existing) S.updateHabit(existing.id, { name: name, frequency: freq });
        else S.addHabit(name, freq);
        close();
      }

      nameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") save();
      });

      body.appendChild(ui.field("Habit name", nameInput,
        App.has("US15") ? null : "Tracked daily for now. Choosing a frequency comes in a later version."));
      if (App.has("US15")) body.appendChild(ui.field("How often", freqRow));
      body.appendChild(ui.button(existing ? "Save changes" : "Save habit", save));

      if (existing && App.has("US18")) {
        body.appendChild(ui.button("Remove habit", function () {
          ui.removeWithUndo("Remove this habit? Its history will be deleted too.", "Habit removed",
            function () { return S.deleteHabit(existing.id); }, close);
        }, "danger"));
      }
    });
  }

  App.views.habits = habits;
  App.views.habitForm = habitForm;
})();
