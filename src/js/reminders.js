/* ===========================================================================
   reminders.js                                             Sprint 3, US33
   Checks for reminders that are due and delivers them.

   LIMITATION, STATED PLAINLY
   There is no server. A reminder can only fire while the application is
   open in a browser tab, including a tab in the background. If the tab is
   closed, the reminder fires the next time the application is opened, and
   is shown as late. Delivering notifications to a closed application would
   need a push server, which would contradict the product's rule that
   nothing leaves the device.

   DELIVERY
   If the user has allowed notifications, a system notification is shown.
   If they have not, or the browser does not support them, a message is
   shown inside the application instead. Either way the reminder is marked
   as delivered so it never fires twice.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.reminders = (function () {
  var CHECK_EVERY_MS = 20000;
  var timer = null;

  function supported() {
    return typeof window.Notification === "function";
  }

  function permission() {
    if (!supported()) return "unsupported";
    return window.Notification.permission; // granted, denied or default
  }

  // Must be called from a user action such as pressing Save, because
  // browsers refuse permission prompts that are not.
  function requestPermission() {
    if (!supported() || permission() !== "default") return;
    try {
      var p = window.Notification.requestPermission();
      if (p && typeof p.then === "function") p.then(function () {}, function () {});
    } catch (err) { /* older browsers, nothing to do */ }
  }

  function due() {
    var now = App.dates.nowLocal();
    return App.state.get().tasks.filter(function (t) {
      return t.reminder && t.reminder.enabled && !t.reminder.firedAt &&
             !t.completed && t.reminder.at <= now;
    });
  }

  function deliver(task) {
    var late = minutesLate(task.reminder.at) > 10;
    var title = late ? "Missed reminder: " + task.title : task.title;
    var body = late
      ? "This was due " + App.dates.formatDateTime(task.reminder.at) +
        ". The application was closed at the time."
      : (task.dueDate ? "Due " + App.dates.format(task.dueDate) : "Reminder");

    var shown = false;
    if (permission() === "granted") {
      try {
        new window.Notification(title, { body: body, tag: task.id });
        shown = true;
      } catch (err) { shown = false; }
    }
    if (!shown) App.ui.toast(title, body);

    App.state.markReminderFired(task.id);
  }

  function minutesLate(at) {
    var p = at.split(/[-T:]/).map(Number);
    var when = new Date(p[0], p[1] - 1, p[2], p[3] || 0, p[4] || 0);
    return (Date.now() - when.getTime()) / 60000;
  }

  function check() {
    if (!App.has("US33")) return 0;
    if (!App.state.get().modules.reminders) return 0;
    var list = due();
    list.forEach(deliver);
    return list.length;
  }

  function start() {
    if (!App.has("US33") || timer) return;
    check();
    timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) check();
    });
  }

  return {
    start: start, check: check, due: due,
    permission: permission, requestPermission: requestPermission
  };
})();
