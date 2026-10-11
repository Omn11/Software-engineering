# Challenges faced, and what we would do differently

Covering Sprints 1 and 2.

## Velocity

| Sprint | Planned | Delivered | Stories |
|---|---|---|---|
| 1 | 33 | 34 | 14 |
| 2 | 33 | 32 | 12 |

Both sprints landed within a point or two of target, but the numbers hide
rework that is described below. Sprint 2's real new output was closer to 26
points once the Sprint 1 code that had to be reopened is subtracted.

---

## Challenge 1: the backlog total was wrong

The backlog document stated 125 points. The 46 rows actually added to 132.
Every number downstream was built on the wrong figure, so the stated quarter
was 31.25 when it should have been 33, and the sprint plan inherited the
error.

It was caught by adding the column, which nobody had done because the total
was written in by hand.

**Doing it over:** the total is a computed value, so it should never be typed.
Keep the backlog in a spreadsheet or a small data file and let the total come
from a formula. The moment a figure in a planning document is maintained by
hand, it is wrong and nobody will notice until it matters.

---

## Challenge 2: Sprint 1 had three unmet preconditions

US14 (create a habit), US19 (create a budget) and US23 (record an expense)
each carry a precondition that the relevant module is enabled. Module
selection is US35, which was originally scheduled for Sprint 2. So three of
the fourteen Sprint 1 stories could not have run.

The fix was pulling US35 forward, which took Sprint 1 from 31 to 34 points.

This was the single most expensive mistake of the project, because it was
caught during implementation rather than during planning. By the time it
surfaced, the habits, budget and expenses screens had already been written
assuming their modules existed.

**Doing it over:** before committing a sprint, walk every selected story's
preconditions and confirm the story that satisfies each one is either already
done or in the same sprint. This is a ten minute check that would have saved
the better part of a day. It should be a standing item at the end of sprint
planning, not something left to the implementer to discover.

---

## Challenge 3: splitting a story from its own inverse

US07 (mark a task complete) was Sprint 1. US08 (reopen a completed task) was
Sprint 2. Treated as separate stories, they produced a Sprint 1 function that
only moved in one direction:

```js
function completeTask(id) { /* sets completed = true */ }
```

Sprint 2 then had to delete that and replace it with:

```js
function setTaskComplete(id, complete) { /* goes both ways */ }
```

along with every call site, the checkbox handler and the detail screen button.
The actual work in US08 was a boolean parameter. The rework around it cost
more than the story itself.

**Doing it over:** a story and its inverse belong in the same sprint. Complete
and reopen, add and remove, enable and disable. Splitting them does not halve
the work, it roughly doubles it, because the first half gets built in a shape
that the second half cannot use. The same pattern nearly repeated with US19
(create a budget) and US22 (edit or delete a budget), which landed in
different sprints for the same reason.

---

## Challenge 4: a story leaked into the wrong sprint

US06 gives tasks a due date. US11 orders the dashboard by that date. Between
them, the Sprint 1 code already had to know what "overdue" means, so the
overdue badge appeared a sprint before US09 was scheduled.

We left it in and documented it rather than artificially removing working
logic. Sprint 2 then delivered the actual story, which is the grouped overdue
section at the top of the task list.

**Doing it over:** this one is not really avoidable, and that is the lesson.
Some stories are a natural consequence of others. US09 should have been
re-estimated downward once US06 and US11 were in Sprint 1, because most of
its cost had already been paid. We estimated the whole backlog once, up front,
and never revisited a number.

---

## Challenge 5: a data rule that no story specified

US21 asks for the remaining budget. Nothing in the backlog says what period
the spending is counted over. Is it since the budget was created? Since the
start of the calendar month? A rolling thirty days?

Three reasonable readings, three different numbers on screen, and no story to
settle it. We chose the start of the current period, which means the calendar
month for a monthly budget and the current Monday for a weekly one, and wrote
that into the comment on `budgetSummary()`.

**Doing it over:** acceptance criteria. Our stories have preconditions and
postconditions, which cover whether a thing can happen and what exists
afterwards. Neither says what the right answer is. One line of acceptance
criteria per story, written during refinement, would have caught this and
probably two or three similar gaps we have not noticed yet.

---

## Challenge 6: hardcoded defaults left by a split module

Because habit frequency was US15 in Sprint 2, Sprint 1 created every habit
with `frequency: "daily"` hardcoded. That worked, but it meant Sprint 2 had to
handle habits that already existed with a frequency the user never chose.

In this case the migration was free, since daily is a valid value. It would
not have been free if Sprint 1 had stored no frequency field at all.

**Doing it over:** when a field is deferred to a later sprint, still write the
field, with a documented default. Never leave it out of the data shape.
Adding a field to data that already exists in people's browsers is far more
expensive than filling one in.

---

## Challenge 7: estimates that were wrong in both directions

| Story | Estimated | Felt like | Why |
|---|---|---|---|
| US28 to US30, notes | 2 each | 1 each | Pure create, edit, delete with no rules |
| US12, today's activities | 3 | 5 | Crosses three modules, each needing its own filter |
| US17, habit progress | 5 | 5 | Correct, the streak calculation earned it |
| US09, overdue | 3 | 1 | Most of it was already built, see Challenge 4 |

The notes stories were overestimated because they were sized by the shape of
the words rather than by the work. Three almost identical stories got three
identical estimates when the second and third were nearly free once the first
existed.

**Doing it over:** estimate stories in groups where they share machinery.
Sizing US28, US29 and US30 as a cluster would have produced four points, not
six, and the two freed points could have absorbed the US12 underestimate.

---

## Challenge 8: no way to test without clearing data by hand

For most of Sprint 1, checking the first run experience meant opening browser
developer tools and clearing localStorage manually, every time. It made
testing the onboarding screen tedious enough that it got tested less than it
should have.

`App.state.reset()` was added partway through Sprint 1 purely as a development
convenience. It is technically US46, which is Sprint 4 work, so it has no
button in the interface.

The automated smoke test (`smoke.js`) did not exist until the Sprint 2 rework
described in Challenge 3, when changing `completeTask` broke three screens at
once and we had no quick way to find out.

**Doing it over:** write the smoke test in Sprint 1, before the first story.
It took about an hour and it would have caught the Challenge 3 breakage in
seconds rather than by clicking through every screen. The argument that there
is no time for tests in the first sprint is exactly backwards, because the
first sprint is when the shape of everything is still moving.

---

## Challenge 9: slicing the backlog by operation instead of by feature

The backlog is organised as create, then edit, then delete, then view, for
each module. That reads well on paper and plans badly, because it spreads one
coherent piece of work across three sprints and forces the rework described in
Challenge 3.

A user cannot meaningfully use "create a habit" without "edit a habit". They
will mistype a name in the first five minutes.

**Doing it over:** slice vertically. One module, fully working, per chunk of
the sprint. "Habits, complete" is a better unit than "create a habit" plus
"edit a habit" two sprints apart. The sprint sizes would come out similar, but
each sprint would end with something a person could actually use rather than
something half wired.

---

## Carrying into Sprint 3

1. Run the precondition check at the end of planning, before committing.
2. Re-estimate anything whose dependencies shipped early.
3. Write one line of acceptance criteria per story during refinement.
4. Keep US24 to US27, the expense stories, together in one sprint rather than
   splitting create from edit again.
5. Add to `smoke.js` as each story lands, not afterwards.

## A note on the stack choice

Sprint 1 was originally written twice, once in React Native and once here,
before settling on plain HTML, CSS and JavaScript. The deciding factor was
onboarding a new team member: the framework version required them to learn the
framework before they could read a screen, and this one does not.

The cost is that we maintain our own conventions instead of inheriting them.
The full redraw on state change, described in the README, is the clearest
example. It is fine at this data size and it will not be fine forever. When it
stops being fine, that is a deliberate decision to revisit, not a surprise.
