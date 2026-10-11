# Story map, Sprints 1 and 2

66 of 132 points. Half the backlog.

## Sprint 1, 34 points

| ID | Story | Pts | Where it lives |
|---|---|---|---|
| US01 | Quick task creation | 2 | `views.taskForm`, `state.addTask` |
| US02 | Add task details | 2 | `views.taskForm` description field |
| US03 | Edit or delete a task | 3 | `views.taskForm` edit mode, `state.updateTask`, `state.deleteTask` |
| US04 | View task details | 2 | `views.taskDetail` |
| US05 | Set task priority | 2 | `views.taskForm` priority row |
| US06 | Set a due date | 2 | `views.taskForm` due row, `dates.js` |
| US07 | Mark a task complete | 2 | `views.taskRow`, `state.setTaskComplete` |
| US10 | View dashboard | 3 | `views.dashboard` |
| US11 | View important tasks | 3 | `views.dashboard` important list |
| US14 | Create a habit | 3 | `views.habitForm`, `state.addHabit` |
| US16 | Complete a habit | 2 | `views.habits` week strip, `state.toggleHabitDay` |
| US19 | Create a budget | 3 | `views.budgetForm`, `state.setBudget` |
| US23 | Record an expense | 2 | `views.expenseForm`, `state.addExpense` |
| US35 | Select modules | 3 | `views.onboarding`, `state.setModules` |

## Sprint 2, 32 points

| ID | Story | Pts | Where it lives |
|---|---|---|---|
| US08 | Reopen a completed task | 2 | `state.setTaskComplete(id, false)` |
| US09 | Overdue task identification | 3 | `views.tasks` overdue group, `dates.overdue` |
| US12 | View today's activities | 3 | `views.dashboard` today strip |
| US15 | Set habit frequency | 2 | `views.habitForm` frequency row |
| US17 | View habit progress | 5 | `state.habitProgress`, meter in `views.habits` |
| US18 | Edit or remove a habit | 3 | `views.habitForm` edit mode, `state.updateHabit`, `state.deleteHabit` |
| US20 | Set a budget period | 2 | `views.budgetForm` period row |
| US21 | View remaining budget | 3 | `state.budgetSummary`, dashboard and money cards |
| US22 | Edit or delete a budget | 3 | `views.budgetForm`, `state.deleteBudget` |
| US28 | Create a note | 2 | `views.noteForm`, `state.addNote` |
| US29 | Edit a note | 2 | `views.noteForm` edit mode, `state.updateNote` |
| US30 | Delete a note | 2 | `state.deleteNote` |

## Preconditions that drove the ordering

US14, US19 and US23 each require their module to be enabled, which is why
US35 sits in Sprint 1 rather than Sprint 2. `app.render` enforces it: no
other screen is reachable until module selection is done.

US21 requires both a budget (US19, Sprint 1) and recorded expenses (US23,
Sprint 1), which is why it could not have landed earlier than Sprint 2.

US28 to US30 required the Notes module to be offered at onboarding, so the
onboarding screen changed in Sprint 2 to make Notes selectable. It was
disabled in Sprint 1.

## Not implemented

| ID | Story | Sprint | Where the gap shows |
|---|---|---|---|
| US13 | Progress summary | 4 | No cross-module summary |
| US24 | Expense categories | 3 | No category field |
| US25 | Edit or delete an expense | 3 | Expense rows are read only |
| US26 | Expense history | 3 | Flat list capped at 20, no grouping or range |
| US27 | Expense to budget comparison | 3 | Only the single remaining figure exists |
| US31 | Search notes | 3 | No search field |
| US32 to US34 | Reminders | 3 | Module is disabled at onboarding |
| US36, US37 | Add or remove modules later | 4 | Choice is made once |
| US38 | Adaptive dashboard | 4 | Dashboard order is fixed |
| US39 to US41 | Search, filter, sort tasks | 3 | Task list has one fixed order |
| US42 to US46 | User data | 4 | No profile, sign in, or reset in the interface |

Two deliberate exceptions, both noted in `CHALLENGES.md`:

- `state.reset()` exists in code but has no button. It is US46 (Sprint 4). It
  is there because testing Sprint 1 without it was painful.
- The overdue badge appeared in Sprint 1 ahead of US09, because US06 and US11
  together already required the app to know what overdue means. Sprint 2 added
  the grouped overdue section, which is the actual story.
