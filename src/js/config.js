/* ===========================================================================
   config.js
   Which sprint this build represents, and which sprint each story belongs to.

   Every feature in the application is guarded by its story ID:

       if (App.has("US21")) { ...show the remaining budget... }

   App.has() is true when that story's sprint is at or below the sprint this
   build is for. So the same source produces the Sprint 1 build, the Sprint 2
   build, and so on, and each one shows exactly what that sprint delivered.

   build.py rewrites the SPRINT line below for each build. When working on
   the source directly, leave it at the latest sprint.
   =========================================================================== */

var App = window.App || {};
window.App = App;

App.config = {
  sprint: 5, // SPRINT
  name: "Personal Manager"
};

App.STORY_SPRINT = {
  // Sprint 1, Foundation
  US01: 1, US02: 1, US03: 1, US04: 1, US05: 1, US06: 1, US07: 1,
  US10: 1, US11: 1, US14: 1, US16: 1, US19: 1, US23: 1, US35: 1,

  // Sprint 2, Core Module Completion
  US08: 2, US09: 2, US12: 2, US15: 2, US17: 2, US18: 2, US20: 2,
  US21: 2, US22: 2, US28: 2, US29: 2, US30: 2,

  // Sprint 3, Feature Completion and Testing
  US24: 3, US25: 3, US26: 3, US27: 3, US31: 3, US32: 3, US33: 3,
  US34: 3, US39: 3, US40: 3, US41: 3,

  // Sprint 4, Improvements and Data Control.
  // US43 Sign In and Sign Out was removed: the app has no server, so there
  // is no account to sign in to. US51 came out of the Sprint 3 offline test.
  US13: 4, US36: 4, US37: 4, US38: 4, US42: 4, US44: 4,
  US45: 4, US46: 4, US51: 4,

  // Sprint 5, Interactive Design
  US47: 5, US48: 5, US49: 5, US50: 5,
  US52: 5, US53: 5, US54: 5, US55: 5, US56: 5
};

App.has = function (storyId) {
  var s = App.STORY_SPRINT[storyId];
  return s !== undefined && s <= App.config.sprint;
};

/* True only if every listed story is in this build. */
App.hasAll = function (ids) {
  for (var i = 0; i < ids.length; i++) if (!App.has(ids[i])) return false;
  return true;
};
