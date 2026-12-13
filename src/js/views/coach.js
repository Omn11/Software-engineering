/* ===========================================================================
   views/coach.js                                                 Sprint 5
   US47 View Insights, US48 Dismiss an Insight,
   US49 See the Figures Behind an Insight, US50 Insufficient Data Notice

   Reads App.coach. The dashboard shows the strongest insight; the full
   list opens in a sheet.
   =========================================================================== */

var App = window.App || {};
window.App = App;
App.views = App.views || {};

(function () {
  var el = App.ui.el;
  var ui = App.ui;
  var S = App.state;

  var TAGS = { attention: "Worth a look", suggestion: "Suggestion", note: "Noticed" };

  function insightCard(insight, onDismiss) {
    return el("div.insight.is-" + insight.severity, {}, [
      el("div.head-row", {}, [
        el("span.insight-tag", { text: TAGS[insight.severity] || "Noticed" }),
        App.has("US48") && onDismiss
          ? el("button.link", {
              type: "button", text: "Dismiss",
              onclick: function (e) { e.stopPropagation(); onDismiss(); }
            })
          : null
      ]),
      el("p.insight-title", { text: insight.title }),
      // US49: the body is where every figure the insight rests on is quoted.
      App.has("US49") ? el("p.insight-body", { text: insight.body }) : null,
      insight.suggestion ? el("p.insight-suggestion", { text: insight.suggestion }) : null
    ]);
  }

  function coachSection() {
    if (!App.has("US47") || !App.coach) return el("span");
    var report = App.coach.analyse();

    // US50: say there is not enough to go on, rather than inventing a tip.
    if (report.warmingUp && App.has("US50")) {
      return el("div", {}, [
        ui.sectionLabel("Coach"),
        el("div.card", {}, [
          el("p.body", {
            text: "Not enough recorded yet to say anything useful. Give it a few days " +
                  "of real use and patterns will start showing here."
          })
        ])
      ]);
    }

    if (!report.insights.length) {
      return el("div", {}, [
        ui.sectionLabel("Coach"),
        el("div.card", {}, [
          el("p.body", {
            text: "Nothing stands out at the moment. Tasks are landing on time, habits " +
                  "are near target and spending is on pace."
          })
        ])
      ]);
    }

    var top = report.insights[0];
    var rest = report.insights.length - 1;
    return el("div", {}, [
      ui.sectionLabel("Coach"),
      insightCard(top, function () { S.dismissInsight(top.id); }),
      rest > 0
        ? ui.button("See " + rest + " more " + (rest === 1 ? "insight" : "insights"),
                    function () { coachSheet(); }, "ghost")
        : null
    ]);
  }

  function coachSheet() {
    ui.openSheet("Coach", function (body) {
      var report = App.coach.analyse();
      body.appendChild(el("p.meta", {
        text: "Worked out from " + report.daysOfHistory + " days of your own records, " +
              "on this device. Nothing here leaves the browser."
      }));
      if (!report.insights.length) {
        body.appendChild(ui.emptyState(
          "Nothing to report",
          "Dismissed insights come back only if the pattern is still there in two weeks."
        ));
      } else {
        report.insights.forEach(function (insight) {
          body.appendChild(insightCard(insight, function () {
            S.dismissInsight(insight.id);
            ui.closeSheet();
            coachSheet();
          }));
        });
      }
      if (App.has("US48")) {
        body.appendChild(ui.button("Restore dismissed insights", function () {
          S.restoreInsights();
          ui.closeSheet();
          coachSheet();
        }, "ghost"));
      }
      body.appendChild(ui.laterNote(
        "The coach reads tasks, habits and spending. It has no model and makes no " +
        "network call. Every figure it quotes can be checked against the screen it came from."
      ));
    });
  }

  App.views.coachSection = coachSection;
  App.views.coachSheet = coachSheet;
})();
