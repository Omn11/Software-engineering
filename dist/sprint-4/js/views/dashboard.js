/* ===========================================================================
   views/dashboard.js
   US10 View Dashboard, US11 Important Tasks          Sprint 1
   US12 Today's Activities, US21 budget card          Sprint 2
   US13 Progress Summary, US38 Adaptive Dashboard     Sprint 4
   Coach section, US47                                Sprint 5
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

  function greeting() {
    var h = new Date().getHours();
    var part = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    var p = S.get().profile;
    return App.has("US42") && p && p.name ? part + ", " + p.name : null;
  }

  /* ------------------------------------------------- module blocks --- */

  // US11
  function tasksBlock() {
    var d = S.get();
    var horizon = D.shift(7);
    var important = sh.sortByDue(d.tasks.filter(function (t) {
      if (t.completed) return false;
      if (t.priority === "high") return true;
      return !!t.dueDate && t.dueDate <= horizon;
    })).slice(0, 6);

    var node = el("section.dash-block", { "data-module": "tasks" }, [
      ui.sectionLabel("Important and upcoming")
    ]);
    if (!important.length) {
      node.appendChild(ui.emptyState(
        "Nothing needs you right now",
        "Tasks that are high priority, due soon, or overdue show up here."
      ));
    } else {
      important.forEach(function (t) { node.appendChild(sh.taskRow(t)); });
    }
    node.appendChild(ui.button("Add a task", function () { App.views.taskForm(null); }));
    return node;
  }

  // US12, the habit half of today's activities
  function habitsBlock() {
    var d = S.get();
    if (!App.has("US12") || !d.modules.habits) return null;
    var today = D.today();
    var left = d.habits.filter(function (h) { return h.completions.indexOf(today) === -1; });

    var node = el("section.dash-block", { "data-module": "habits" }, [
      ui.sectionLabel("Habits today")
    ]);
    if (!d.habits.length) {
      node.appendChild(el("p.body", { text: "No habits yet." }));
    } else if (!left.length) {
      node.appendChild(el("p.body", { text: "Every habit is done for today." }));
    } else {
      left.slice(0, 4).forEach(function (h) {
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
    return node;
  }

  // US21 on the dashboard
  function moneyBlock() {
    var d = S.get();
    if (!App.has("US21") || !d.modules.budget) return null;
    var s = S.budgetSummary();
    if (!s) return null;
    return el("section.dash-block", { "data-module": "money" }, [
      ui.sectionLabel("Budget"),
      el("div.card", {}, [
        el("div.head-row", {}, [
          el("span.card-strong" + (s.remaining < 0 ? ".is-over" : ""), {
            text: ui.money(s.remaining) + " left"
          }),
          el("span.meta", { text: "of " + ui.money(s.amount) })
        ]),
        sh.meter(s.ratio, s.remaining < 0)
      ])
    ]);
  }

  /* ---------------------------------------------- US12 today strip --- */
  function todayStrip() {
    if (!App.has("US12")) return null;
    var d = S.get();
    var today = D.today();
    var dueToday = d.tasks.filter(function (t) { return !t.completed && t.dueDate === today; }).length;
    var overdue = d.tasks.filter(function (t) { return !t.completed && D.overdue(t.dueDate); }).length;
    var habitsLeft = d.modules.habits
      ? d.habits.filter(function (h) { return h.completions.indexOf(today) === -1; }).length
      : 0;
    var spentToday = d.modules.expenses
      ? d.expenses.filter(function (e) { return e.date === today; })
          .reduce(function (s, e) { return s + e.amount; }, 0)
      : 0;

    var chips = [];
    if (dueToday) chips.push(dueToday + (dueToday === 1 ? " task due" : " tasks due"));
    if (overdue) chips.push(overdue + " overdue");
    if (habitsLeft) chips.push(habitsLeft + (habitsLeft === 1 ? " habit left" : " habits left"));
    if (spentToday) chips.push(ui.money(spentToday) + " spent today");

    return el("div", {}, [
      ui.sectionLabel("Today's activities"),
      chips.length
        ? el("div.today-strip", {}, chips.map(function (c) { return el("div.chip", { text: c }); }))
        : el("p.body", { text: "Nothing is scheduled for today." })
    ]);
  }

  /* -------------------------------------------- US13 summary card ---- */
  function arrow(now, before) {
    if (now > before) return "up from " + before;
    if (now < before) return "down from " + before;
    return "same as last week";
  }

  // bare: the card on its own, for the Progress Summary sheet in Settings.
  function summaryCard(bare) {
    if (!App.has("US13")) return null;
    var d = S.get();
    var p = S.progressSummary();
    var lines = [];
    lines.push(el("div.sum-row", {}, [
      el("span.sum-num", { text: String(p.tasksThis) }),
      el("span.sum-label", {
        text: (p.tasksThis === 1 ? "task" : "tasks") + " completed  \u00b7  " +
              arrow(p.tasksThis, p.tasksLast)
      })
    ]));
    if (d.modules.habits && p.habitCount) {
      lines.push(el("div.sum-row", {}, [
        el("span.sum-num", { text: p.habitsOnTarget + "/" + p.habitCount }),
        el("span.sum-label", {
          text: "habits on target  \u00b7  " + p.checkinsThis + " check-ins, " +
                arrow(p.checkinsThis, p.checkinsLast)
        })
      ]));
    }
    if (d.modules.expenses) {
      lines.push(el("div.sum-row", {}, [
        el("span.sum-num", { text: ui.money(p.spentThis) }),
        el("span.sum-label", {
          text: "spent this week  \u00b7  " +
                (p.spentThis > p.spentLast ? "more than" : p.spentThis < p.spentLast ? "less than" : "same as") +
                " last week (" + ui.money(p.spentLast) + ")"
        })
      ]));
    }
    var card = el("div.card.summary", {}, lines);
    if (bare) return card;
    return el("div", {}, [ui.sectionLabel("This week"), card]);
  }

  /* --------------------------------------------------------- screen --- */
  function dashboard() {
    var d = S.get();
    var g = greeting();

    var node = el("div.pad", {}, [
      el("div.head-row", {}, [
        el("h1.title", { text: "Today" }),
        el("span.meta", {
          text: d.tasks.filter(function (t) { return !t.completed; }).length + " open"
        })
      ]),
      g ? el("p.body.greeting", { text: g }) : null
    ]);

    node.appendChild(todayStrip() || el("span"));
    var sum = summaryCard();
    if (sum) node.appendChild(sum);

    if (App.has("US47") && App.views.coachSection) {
      node.appendChild(App.views.coachSection());
    }

    // US38: before Sprint 4 the order is fixed. From Sprint 4 the module
    // blocks are ordered by how much the user actually uses each module.
    var blocks = [
      { key: "habits", build: habitsBlock },
      { key: "money", build: moneyBlock },
      { key: "tasks", build: tasksBlock }
    ];
    if (App.has("US38")) {
      blocks.sort(function (a, b) {
        return S.usageScore(b.key) - S.usageScore(a.key);
      });
    }
    blocks.forEach(function (b) {
      var n = b.build();
      if (n) node.appendChild(n);
    });

    var note = sh.later(["US12", "US13", "US38"],
      "A summary of the week and a dashboard that reorders itself around how you use it come in later versions.");
    if (note) node.appendChild(note);
    return node;
  }

  App.views.dashboard = dashboard;
  App.views.summaryCard = summaryCard;
})();
