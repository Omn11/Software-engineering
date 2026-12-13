/* ===========================================================================
   views/money.js
   US19 Create Budget, US23 Record Expense                    Sprint 1
   US20 Period, US21 Remaining, US22 Edit Budget              Sprint 2
   US24 Category, US25 Edit Expense, US26 History,
   US27 Compare With Budget                                   Sprint 3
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

  var range = "period"; // US26, kept in memory only

  /* -------------------------------------------------------- budget --- */
  function budgetCard() {
    var d = S.get();
    if (!d.budget) {
      return el("div.card", {}, [
        el("p.body", { text: "No budget set yet." }),
        ui.button("Set a budget", function () { budgetForm(); })
      ]);
    }

    var periodLabel = d.budget.period === "weekly" ? "Weekly budget" : "Monthly budget";

    if (!App.has("US21")) {
      // Sprint 1: the amount only. Nothing is subtracted yet.
      return el("div.card", {}, [
        el("p.meta", { text: periodLabel }),
        el("p.amount", { text: ui.money(d.budget.amount) }),
        el("p.meta", { text: "Set on " + D.format(d.budget.startedAt) })
      ]);
    }

    var s = S.budgetSummary();
    return el("div.card", {}, [
      el("p.meta", { text: periodLabel }),
      el("p.amount" + (s.remaining < 0 ? ".is-over" : ""), {
        text: ui.money(s.remaining) + " left"
      }),
      sh.meter(s.ratio, s.remaining < 0),
      el("p.meta", {
        text: ui.money(s.spent) + " spent of " + ui.money(s.amount) +
              " since " + D.format(s.from)
      }),
      App.has("US22")
        ? el("div.row-actions", {}, [
            el("button.link", {
              type: "button", text: "Edit",
              onclick: function () { budgetForm(); }
            }),
            el("button.link.is-danger", {
              type: "button", text: "Delete",
              onclick: function () {
                ui.confirmThen("Delete this budget?", function () { S.deleteBudget(); });
              }
            })
          ])
        : null
    ]);
  }

  /* --------------------------------------------- US27 comparison ----- */
  function comparison() {
    if (!App.has("US27")) return null;
    var c = S.budgetComparison();
    if (!c) return null;

    var statusText = {
      "over": "You have gone over this budget.",
      "ahead": "Spending is ahead of pace. " + Math.round(c.used * 100) +
               " percent of the budget is gone, " + Math.round(c.elapsed * 100) +
               " percent of the period has passed.",
      "on-track": "Spending is on pace. " + Math.round(c.used * 100) +
                  " percent of the budget is gone, " + Math.round(c.elapsed * 100) +
                  " percent of the period has passed."
    }[c.status];

    var node = el("div.card.compare", {}, [
      el("p.compare-status.is-" + c.status, { text: statusText })
    ]);

    if (!c.rows.length) {
      node.appendChild(el("p.meta", { text: "No spending recorded in this period yet." }));
    } else {
      c.rows.forEach(function (r) {
        node.appendChild(el("div.cat-row", {}, [
          el("div.head-row", {}, [
            el("span.cat-name", { text: r.label }),
            el("span.cat-amount", {
              text: ui.money(r.spent) + "  \u00b7  " +
                    Math.round(r.shareOfBudget * 100) + "% of budget"
            })
          ]),
          sh.meter(r.shareOfBudget, false)
        ]));
      });
    }
    return el("div", {}, [ui.sectionLabel("Where it went"), node]);
  }

  /* ------------------------------------------------- expense rows ---- */
  function expenseRow(e) {
    var editable = App.has("US25");
    var fresh = S.isRecent && S.isRecent(e.id) ? ".is-fresh" : "";
    return el("div.row" + (editable ? "" : ".is-static") + fresh, {
      role: editable ? "button" : null,
      tabindex: editable ? "0" : null,
      onclick: editable ? function () { expenseForm(e.id); } : null,
      onkeydown: editable ? function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); expenseForm(e.id); }
      } : null
    }, [
      el("div.row-body", {}, [
        el("p.row-title", { text: e.description }),
        el("p.row-meta", {
          text: D.format(e.date) +
                (App.has("US24") ? "  \u00b7  " + S.categoryLabel(e.category) : "")
        })
      ]),
      el("span.row-amount", { text: ui.money(e.amount) })
    ]);
  }

  // US26 View Expense History
  function history() {
    var node = el("div");
    var chooser = el("div");
    var list = el("div");

    function paint() {
      ui.clear(chooser).appendChild(ui.choiceRow([
        { label: "This period", value: "period" },
        { label: "Last month", value: "last-month" },
        { label: "All", value: "all" }
      ], range, function (v) { range = v; paint(); }));

      ui.clear(list);
      var h = S.expenseHistory(range);
      list.appendChild(el("p.meta.result-count", {
        text: h.count + (h.count === 1 ? " expense" : " expenses") +
              "  \u00b7  " + ui.money(h.total) + " total"
      }));
      if (!h.count) {
        list.appendChild(ui.emptyState("Nothing in this range", "Try a wider range."));
        return;
      }
      h.groups.forEach(function (g) {
        list.appendChild(el("div.group-head", {}, [
          el("span", { text: g.label }),
          el("span", { text: ui.money(g.total) })
        ]));
        g.items.forEach(function (e) { list.appendChild(expenseRow(e)); });
      });
    }
    paint();
    node.appendChild(chooser);
    node.appendChild(list);
    return node;
  }

  /* ---------------------------------------------------------- screen --- */
  function money() {
    var d = S.get();
    var node = el("div.pad");

    if (d.modules.budget) {
      node.appendChild(ui.sectionLabel("Budget"));
      node.appendChild(budgetCard());
      if (d.modules.expenses && d.budget) {
        var cmp = comparison();
        if (cmp) node.appendChild(cmp);
      }
    }

    if (d.modules.expenses) {
      node.appendChild(ui.sectionLabel(App.has("US26") ? "Expense history" : "Recorded expenses"));
      if (!d.expenses.length) {
        node.appendChild(ui.emptyState(
          "Nothing recorded yet",
          "Use the button in the corner to record what you spend."
        ));
      } else if (App.has("US26")) {
        node.appendChild(history());
      } else {
        d.expenses.slice(0, 20).forEach(function (e) { node.appendChild(expenseRow(e)); });
      }
    }

    var note = sh.later(["US21", "US24", "US25", "US26", "US27"],
      App.has("US21")
        ? "Spending categories, editing an expense, a full history and a comparison with the budget come in a later version."
        : "How much of the budget is left, spending categories and a full expense history come in later versions.");
    if (note) node.appendChild(note);
    return node;
  }

  /* ----------------------------------------------------------- forms --- */

  // US19 Create a Budget, US20 Set a Budget Period, US22 edit.
  function budgetForm() {
    var existing = S.get().budget;
    ui.openSheet(existing ? "Edit budget" : "Set a budget", function (body, close) {
      var amountInput = ui.input({
        placeholder: "900.00", inputmode: "decimal",
        value: existing ? String(existing.amount) : ""
      });
      var period = existing ? existing.period : "monthly";
      var periodRow = el("div");
      function paintPeriod() {
        ui.clear(periodRow).appendChild(ui.choiceRow([
          { label: "Weekly", value: "weekly" },
          { label: "Monthly", value: "monthly" }
        ], period, function (v) { period = v; paintPeriod(); }));
      }
      paintPeriod();

      function save() {
        var amount = Number(String(amountInput.value).replace(/[^0-9.]/g, ""));
        if (!isFinite(amount) || amount <= 0) { amountInput.focus(); return; }
        S.setBudget(amount, period);
        close();
      }
      amountInput.addEventListener("keydown", function (e) { if (e.key === "Enter") save(); });

      body.appendChild(ui.field("Amount", amountInput,
        App.has("US20") ? null : "Monthly for now. Other periods come in a later version."));
      if (App.has("US20")) body.appendChild(ui.field("Period", periodRow));
      body.appendChild(ui.button("Save budget", save));
    });
  }

  // US23 Record an Expense, US24 Category, US25 edit and delete.
  function expenseForm(expenseId) {
    var existing = expenseId
      ? S.get().expenses.filter(function (e) { return e.id === expenseId; })[0]
      : null;

    ui.openSheet(existing ? "Edit expense" : "Record expense", function (body, close) {
      var amountInput = ui.input({
        placeholder: "62.40", inputmode: "decimal",
        value: existing ? String(existing.amount) : ""
      });
      var whatInput = ui.input({
        placeholder: "Groceries",
        value: existing ? existing.description : ""
      });

      var category = existing ? existing.category : "food";
      var catRow = el("div");
      function paintCat() {
        ui.clear(catRow).appendChild(
          el("div.choices.wrap", {}, S.CATEGORIES.map(function (c) {
            var active = c.value === category;
            return el("button.choice" + (active ? ".is-active" : ""), {
              type: "button", text: c.label,
              onclick: function () { category = c.value; paintCat(); }
            });
          }))
        );
      }
      paintCat();

      var when = existing ? "keep" : "today";
      var whenRow = el("div");
      function paintWhen() {
        var opts = [{ label: "Today", value: "today" }, { label: "Yesterday", value: "yesterday" }];
        if (existing) opts.unshift({ label: "Keep " + D.format(existing.date), value: "keep" });
        ui.clear(whenRow).appendChild(ui.choiceRow(opts, when, function (v) { when = v; paintWhen(); }));
      }
      paintWhen();

      function save() {
        var amount = Number(String(amountInput.value).replace(/[^0-9.]/g, ""));
        var what = whatInput.value.trim();
        if (!isFinite(amount) || amount <= 0) { amountInput.focus(); return; }
        if (!what) { whatInput.focus(); return; }
        var date = when === "keep" ? existing.date
                 : when === "today" ? D.today() : D.shift(-1);
        if (existing) {
          S.updateExpense(existing.id, {
            amount: amount, description: what, date: date,
            category: App.has("US24") ? category : existing.category
          });
        } else {
          S.addExpense({ amount: amount, description: what, date: date, category: category });
        }
        close();
      }
      whatInput.addEventListener("keydown", function (e) { if (e.key === "Enter") save(); });

      body.appendChild(ui.field("Amount", amountInput));
      body.appendChild(ui.field("What was it for?", whatInput));
      if (App.has("US24")) body.appendChild(ui.field("Category", catRow));
      body.appendChild(ui.field("When", whenRow));
      body.appendChild(ui.button(existing ? "Save changes" : "Save expense", save));

      if (existing && App.has("US25")) {
        body.appendChild(ui.button("Delete expense", function () {
          ui.removeWithUndo("Delete this expense?", "Expense deleted",
            function () { return S.deleteExpense(existing.id); }, close);
        }, "danger"));
      }
    });
  }

  App.views.money = money;
  App.views.budgetForm = budgetForm;
  App.views.expenseForm = expenseForm;
  App.views._moneyRange = function (v) { if (v) range = v; return range; };
})();
