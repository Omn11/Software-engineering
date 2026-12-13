/* ===========================================================================
   coach.js
   Looks at what the user has actually recorded and reports patterns worth
   acting on.

   WHAT THIS IS
   A rules engine. Every insight below is derived arithmetic over data that
   is already in local storage. There is no model, no training and no
   network call. The word "learns" means it reads the user's own history and
   the conclusions change as that history changes.

   WHAT THIS IS NOT
   It is not a chatbot and it does not send anything anywhere. That is a
   product requirement, not a technical shortcut: the application's whole
   claim is that personal information stays on the device.

   TWO RULES EVERY INSIGHT MUST FOLLOW
   1. It must cite the numbers it is based on, so the user can disagree.
   2. It must gate on having enough data. A tip engine that speaks on day
      one is guessing, and a wrong guess early costs more trust than a
      right one later earns.
   =========================================================================== */

var App = window.App || {};
window.App = App;

/* Sprint 5: US47 View Insights, US48 Dismiss, US49 Figures, US50 Notice */

App.coach = (function () {
  var D = App.dates;

  /* How long a dismissed insight stays quiet before it may return, and only
     then if the underlying pattern is still there.                        */
  var SNOOZE_DAYS = 14;

  /* ------------------------------------------------------------ context ---
     Everything the rules need, computed once per run.                     */
  function buildContext(d) {
    var today = D.today();
    var week = D.weekKeys();

    // How long there has been anything to look at. Several rules need this.
    var stamps = []
      .concat(d.tasks.map(function (t) { return t.createdAt; }))
      .concat(d.habits.map(function (h) { return h.createdAt; }))
      .concat(d.expenses.map(function (e) { return e.createdAt; }))
      .filter(function (n) { return !!n; });
    var firstSeen = stamps.length ? Math.min.apply(null, stamps) : Date.now();
    var daysOfHistory = Math.floor((Date.now() - firstSeen) / 86400000);

    var open = d.tasks.filter(function (t) { return !t.completed; });
    var done = d.tasks.filter(function (t) { return t.completed; });

    // Of the tasks that were completed and had a due date, how many landed
    // after that date.
    var judged = done.filter(function (t) { return t.dueDate && t.completedOn; });
    var late = judged.filter(function (t) { return t.completedOn > t.dueDate; });

    // Open tasks nobody has touched in a fortnight.
    var stale = open.filter(function (t) {
      return t.createdAt && (Date.now() - t.createdAt) > 14 * 86400000;
    });

    // Which weekday habits are missed on, across every habit.
    // Index 0 is Monday, matching the week strip.
    var byWeekday = [0, 0, 0, 0, 0, 0, 0];
    var chances = [0, 0, 0, 0, 0, 0, 0];
    d.habits.forEach(function (h) {
      var start = D.key(new Date(h.createdAt));
      for (var i = 0; i < 56; i++) {
        var day = D.shift(-i);
        if (day < start || day > today) continue;
        var idx = (new Date(day + "T00:00:00").getDay() + 6) % 7;
        chances[idx]++;
        if (h.completions.indexOf(day) !== -1) byWeekday[idx]++;
      }
    });

    var habitStats = d.habits.map(function (h) {
      var p = App.state.habitProgress(h);
      // How many of the last four full weeks hit the target.
      var weeksMet = 0;
      var weeksChecked = 0;
      for (var w = 1; w <= 4; w++) {
        var keys = [];
        for (var k = 0; k < 7; k++) keys.push(D.shift(-(w * 7) + k));
        if (keys[0] < D.key(new Date(h.createdAt))) continue;
        weeksChecked++;
        var hits = keys.filter(function (x) {
          return h.completions.indexOf(x) !== -1;
        }).length;
        if (hits >= p.target) weeksMet++;
      }
      return {
        habit: h,
        progress: p,
        weeksMet: weeksMet,
        weeksChecked: weeksChecked
      };
    });

    var summary = d.budget ? App.state.budgetSummary() : null;

    // How far through the current budget period we are, 0 to 1.
    var periodRatio = null;
    if (summary) {
      if (summary.period === "weekly") {
        periodRatio = (week.indexOf(today) + 1) / 7;
      } else {
        var now = new Date();
        var daysInMonth = new Date(
          now.getFullYear(), now.getMonth() + 1, 0
        ).getDate();
        periodRatio = now.getDate() / daysInMonth;
      }
    }

    var lastExpenseDate = d.expenses.length ? d.expenses[0].date : null;

    return {
      d: d,
      today: today,
      daysOfHistory: daysOfHistory,
      open: open,
      done: done,
      judged: judged,
      late: late,
      stale: stale,
      byWeekday: byWeekday,
      chances: chances,
      habitStats: habitStats,
      summary: summary,
      periodRatio: periodRatio,
      lastExpenseDate: lastExpenseDate
    };
  }

  function pct(a, b) {
    return b > 0 ? Math.round((a / b) * 100) : 0;
  }

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  /* -------------------------------------------------------------- rules ---
     Each rule returns an insight object or null. Order here is the order
     they are considered; the list is capped before display.
  --------------------------------------------------------------------- */
  var RULES = [

    /* --- tasks ------------------------------------------------------- */

    {
      id: "late-finisher",
      run: function (c) {
        if (c.judged.length < 5) return null;
        var rate = pct(c.late.length, c.judged.length);
        if (rate < 40) return null;
        return {
          severity: "attention",
          title: "Most of your tasks finish after the due date",
          body: plural(c.late.length, "task", "tasks") + " of " +
                c.judged.length + " with a due date were completed late, " +
                "which is " + rate + " percent. The dates you are setting " +
                "may be when you hope to finish rather than when you " +
                "realistically will.",
          suggestion: "Try setting the next few due dates two or three days " +
                      "later than feels right, and see whether the rate drops."
        };
      }
    },

    {
      id: "priority-inflation",
      run: function (c) {
        if (c.open.length < 6) return null;
        var high = c.open.filter(function (t) { return t.priority === "high"; });
        var rate = pct(high.length, c.open.length);
        if (rate < 60) return null;
        return {
          severity: "attention",
          title: "Almost everything is marked high priority",
          body: high.length + " of your " + c.open.length + " open tasks are " +
                "high priority, which is " + rate + " percent. When most " +
                "things are urgent the label stops telling you anything, and " +
                "the dashboard fills up with items that are not actually the " +
                "most pressing.",
          suggestion: "Pick the three that genuinely come first and drop the " +
                      "rest to medium."
        };
      }
    },

    {
      id: "stale-tasks",
      run: function (c) {
        if (c.stale.length < 3) return null;
        return {
          severity: "suggestion",
          title: plural(c.stale.length, "task has", "tasks have") +
                 " been open for over two weeks",
          body: "These have sat untouched since they were added. A task that " +
                "survives a fortnight without being started is usually either " +
                "not actually wanted, or too big to start.",
          suggestion: "Delete the ones you no longer want. For the rest, " +
                      "replace each with the single next action it needs."
        };
      }
    },

    {
      id: "no-due-dates",
      run: function (c) {
        if (c.open.length < 5) return null;
        var undated = c.open.filter(function (t) { return !t.dueDate; });
        var rate = pct(undated.length, c.open.length);
        if (rate < 70) return null;
        return {
          severity: "suggestion",
          title: "Most of your tasks have no due date",
          body: undated.length + " of " + c.open.length + " open tasks are " +
                "undated. Undated tasks never appear in the dashboard unless " +
                "they are high priority, so they are effectively invisible " +
                "until you go looking.",
          suggestion: "Add a date to the handful that actually matter this " +
                      "week. The rest can stay undated without harm."
        };
      }
    },

    {
      id: "task-throughput",
      run: function (c) {
        if (c.daysOfHistory < 14 || c.done.length < 6) return null;
        var perWeek = (c.done.length / (c.daysOfHistory / 7));
        if (c.open.length < perWeek * 3) return null;
        return {
          severity: "attention",
          title: "You are adding tasks faster than you finish them",
          body: "You complete roughly " + perWeek.toFixed(1) + " tasks a week " +
                "and currently have " + c.open.length + " open, which is " +
                "about " + Math.round(c.open.length / perWeek) + " weeks of " +
                "work at your actual pace.",
          suggestion: "The list grows faster than it shrinks. Either clear " +
                      "some out deliberately or accept that the bottom of it " +
                      "is never getting done."
        };
      }
    },

    /* --- habits ------------------------------------------------------ */

    {
      id: "habit-target-too-high",
      run: function (c) {
        var struggling = c.habitStats.filter(function (s) {
          return s.weeksChecked >= 2 && s.weeksMet === 0;
        });
        if (!struggling.length) return null;
        var s = struggling[0];
        var freq = s.habit.frequency;
        var easier = freq === "daily" ? "three times a week"
                   : freq === "threePerWeek" ? "once a week"
                   : null;
        if (!easier) return null;
        return {
          severity: "suggestion",
          title: "\u201c" + s.habit.name + "\u201d has not hit its target yet",
          body: "It is set to " +
                App.state.FREQUENCY_LABELS[freq].toLowerCase() +
                " and has missed the target in each of the last " +
                plural(s.weeksChecked, "week", "weeks") + ". A target you " +
                "never reach stops being information and starts being a " +
                "reminder that you are failing.",
          suggestion: "Drop it to " + easier + ". A target you actually hit " +
                      "is worth more than an ambitious one you do not."
        };
      }
    },

    {
      id: "weak-weekday",
      run: function (c) {
        var totalChances = c.chances.reduce(function (a, b) { return a + b; }, 0);
        if (totalChances < 28) return null;

        var rates = c.byWeekday.map(function (hits, i) {
          return { i: i, rate: c.chances[i] > 0 ? hits / c.chances[i] : null };
        }).filter(function (r) { return r.rate !== null; });
        if (rates.length < 7) return null;

        rates.sort(function (a, b) { return a.rate - b.rate; });
        var worst = rates[0];
        var best = rates[rates.length - 1];
        if (best.rate - worst.rate < 0.35) return null;

        var names = ["Monday", "Tuesday", "Wednesday", "Thursday",
                     "Friday", "Saturday", "Sunday"];
        return {
          severity: "suggestion",
          title: names[worst.i] + " is your weakest day",
          body: "Across all your habits you complete " +
                Math.round(worst.rate * 100) + " percent on " +
                names[worst.i] + ", against " + Math.round(best.rate * 100) +
                " percent on " + names[best.i] + ".",
          suggestion: "Either plan around " + names[worst.i] + " rather than " +
                      "fighting it, or move whatever you do on " +
                      names[best.i] + " earlier in the day on " +
                      names[worst.i] + "."
        };
      }
    },

    {
      id: "too-many-habits",
      run: function (c) {
        if (c.habitStats.length < 4) return null;
        var behind = c.habitStats.filter(function (s) {
          return !s.progress.met;
        });
        if (behind.length < c.habitStats.length) return null;
        return {
          severity: "attention",
          title: "All " + c.habitStats.length + " habits are behind this week",
          body: "None of them has reached its weekly target. Starting several " +
                "habits at once splits the attention each one needs, and the " +
                "usual result is that every one of them slips rather than one " +
                "of them sticking.",
          suggestion: "Pick the one that matters most and let the others sit " +
                      "at a lower frequency until it holds on its own."
        };
      }
    },

    {
      id: "streak-worth-protecting",
      run: function (c) {
        var best = null;
        c.habitStats.forEach(function (s) {
          var st = s.progress.streak;
          if (st !== null && st >= 7 && (!best || st > best.progress.streak)) {
            best = s;
          }
        });
        if (!best) return null;
        return {
          severity: "note",
          title: "\u201c" + best.habit.name + "\u201d is on a " +
                 best.progress.streak + " day streak",
          body: "That is the longest run you currently have. It is the habit " +
                "most likely to survive a busy week, because it no longer " +
                "needs a decision each day.",
          suggestion: null
        };
      }
    },

    /* --- money -------------------------------------------------------- */

    {
      id: "burn-rate",
      run: function (c) {
        if (!c.summary || c.periodRatio === null) return null;
        if (c.periodRatio < 0.25 || c.summary.amount <= 0) return null;
        var spentRatio = c.summary.spent / c.summary.amount;
        if (spentRatio <= c.periodRatio * 1.25) return null;

        var projected = c.summary.spent / c.periodRatio;
        var over = projected - c.summary.amount;
        if (over <= 0) return null;

        return {
          severity: "attention",
          title: "You are on course to go over budget",
          body: "You are " + Math.round(c.periodRatio * 100) + " percent " +
                "through the period and have spent " +
                Math.round(spentRatio * 100) + " percent of the budget. At " +
                "this rate the period ends around " +
                App.ui.money(projected) + ", which is " +
                App.ui.money(over) + " over.",
          suggestion: "There are " + App.ui.money(c.summary.remaining) +
                      " left to cover " +
                      Math.round((1 - c.periodRatio) * 100) +
                      " percent of the period."
        };
      }
    },

    {
      id: "tracking-lapsed",
      run: function (c) {
        if (!c.summary || !c.lastExpenseDate) return null;
        var gap = Math.floor(
          (new Date(c.today + "T00:00:00") -
           new Date(c.lastExpenseDate + "T00:00:00")) / 86400000
        );
        if (gap < 5) return null;
        return {
          severity: "suggestion",
          title: "No expenses recorded in " + plural(gap, "day", "days"),
          body: "The remaining budget figure is only as good as what has been " +
                "recorded. After a gap this long the number on the Money " +
                "screen is probably flattering.",
          suggestion: "Catch up on the last few days, or lower the budget to " +
                      "match what you are actually tracking."
        };
      }
    },

    {
      id: "repeat-spending",
      run: function (c) {
        if (c.d.expenses.length < 8) return null;
        var groups = {};
        c.d.expenses.forEach(function (e) {
          var k = e.description.toLowerCase().trim();
          if (!groups[k]) groups[k] = { count: 0, total: 0, label: e.description };
          groups[k].count++;
          groups[k].total += e.amount;
        });
        var top = Object.keys(groups).map(function (k) { return groups[k]; })
          .sort(function (a, b) { return b.total - a.total; })[0];
        if (!top || top.count < 4) return null;
        return {
          severity: "note",
          title: "\u201c" + top.label + "\u201d is your biggest repeat cost",
          body: plural(top.count, "entry", "entries") + " adding to " +
                App.ui.money(top.total) + ". Repeat costs are easier to " +
                "change than one-off ones, because changing them once " +
                "changes them every time.",
          suggestion: null
        };
      }
    },

    /* --- cross module -------------------------------------------------- */

    {
      id: "unused-module",
      run: function (c) {
        if (c.daysOfHistory < 14) return null;
        var m = c.d.modules;
        var idle = [];
        if (m.habits && c.d.habits.length === 0) idle.push("Habits");
        if (m.notes && c.d.notes.length === 0) idle.push("Notes");
        if (m.expenses && c.d.expenses.length === 0) idle.push("Expenses");
        if (!idle.length) return null;
        return {
          severity: "suggestion",
          title: idle.join(" and ") +
                 (idle.length > 1 ? " have" : " has") + " stayed empty",
          body: "You switched " +
                (idle.length > 1 ? "these on" : "this on") +
                " at setup but nothing has been recorded in " +
                (idle.length > 1 ? "them" : "it") +
                " in " + c.daysOfHistory + " days. An unused section is " +
                "clutter in an application whose point is restraint.",
          suggestion: "If you are not going to use " +
                      (idle.length > 1 ? "them" : "it") +
                      ", switch " + (idle.length > 1 ? "them" : "it") +
                      " off in Settings. Nothing is deleted and you can switch " +
                      (idle.length > 1 ? "them" : "it") + " back on later."
        };
      }
    }
  ];

  /* ---------------------------------------------------------------- run ---
     Returns insights, strongest first, with dismissed ones filtered out.
  --------------------------------------------------------------------- */
  var ORDER = { attention: 0, suggestion: 1, note: 2 };

  function analyse() {
    var d = App.state.get();
    var c = buildContext(d);
    var dismissed = (d.coach && d.coach.dismissed) || {};
    var out = [];

    RULES.forEach(function (rule) {
      var result;
      try {
        result = rule.run(c);
      } catch (err) {
        // A broken rule must never take the screen down with it.
        console.warn("Coach rule failed: " + rule.id, err);
        return;
      }
      if (!result) return;

      var when = dismissed[rule.id];
      if (when) {
        var days = Math.floor((Date.now() - when) / 86400000);
        if (days < SNOOZE_DAYS) return;
      }

      result.id = rule.id;
      out.push(result);
    });

    out.sort(function (a, b) {
      return ORDER[a.severity] - ORDER[b.severity];
    });

    return {
      insights: out,
      daysOfHistory: c.daysOfHistory,
      // Below this there is not enough recorded for the engine to say
      // anything honest, and it says so rather than inventing a tip.
      warmingUp: c.daysOfHistory < 3 && out.length === 0
    };
  }

  return { analyse: analyse, SNOOZE_DAYS: SNOOZE_DAYS, RULES: RULES };
})();
