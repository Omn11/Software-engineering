# The coach

A section on the dashboard that reports patterns in the user's own records
and suggests what to change.

## What it is

A rules engine. Thirteen rules, each one arithmetic over data already sitting
in local storage. It reads tasks, habits, budget and expenses, and returns
insights ordered by how much they matter.

## What it is not

It is not a language model and it makes no network request. That is a product
decision before it is a technical one. The application's stated difference
from its competitors is that personal information stays on the device. A tips
feature that posted someone's task list, spending history and habit record to
an API would contradict the product description, and it would do it in the one
area where the user is most exposed.

The honest trade is that a local engine can only find patterns somebody
thought to look for in advance. It will never notice something nobody wrote a
rule about. An API-backed version would be more open ended and would cost the
privacy claim. The rule set is extensible; the privacy claim is not
recoverable once given up.

## The two rules every insight follows

**It cites the numbers.** Every insight quotes the figures it is based on, so
the user can check them against the screen they came from and disagree. "Most
of your tasks finish late" is an accusation. "5 of 8 tasks with a due date
were completed late, which is 63 percent" is a fact the user can argue with.

**It gates on having enough data.** Each rule has a minimum before it will
speak: five judged tasks, six open tasks, two full weeks of habit history, a
quarter of the way through a budget period. Below the threshold the coach says
there is not enough recorded yet rather than inventing something. A wrong
guess in week one costs more trust than a right one in week four earns.

## How it adapts

Three ways, all of them reading the user's history rather than storing a model:

1. **Conclusions move with the data.** Nothing is cached. Each render
   recalculates from current records, so an insight disappears the moment the
   pattern it describes does.

2. **Dismissals are remembered.** A dismissed insight stays quiet for 14 days.
   After that it may return, but only if the underlying pattern is still
   there. This is the closest thing to learning in the system: the coach finds
   out what this user does not want to hear about and stops saying it.

3. **Thresholds are relative to the user.** The throughput rule compares the
   open list against this person's own measured completion rate, not against a
   fixed number. Someone finishing two tasks a week and someone finishing
   twenty get different answers from the same rule.

## The rules

| Rule | Fires when | Needs at least |
|---|---|---|
| `late-finisher` | 40 percent or more of dated tasks finished late | 5 judged tasks |
| `priority-inflation` | 60 percent or more of open tasks are high priority | 6 open tasks |
| `stale-tasks` | 3 or more tasks untouched for 14 days | 3 stale tasks |
| `no-due-dates` | 70 percent or more of open tasks undated | 5 open tasks |
| `task-throughput` | Open list exceeds 3 weeks of measured output | 14 days, 6 completions |
| `habit-target-too-high` | A habit missed target every recent week | 2 full weeks |
| `weak-weekday` | One weekday 35 points below the best | 28 recorded chances |
| `too-many-habits` | Every habit behind target at once | 4 habits |
| `streak-worth-protecting` | A daily habit at 7 days or more | 7 day streak |
| `burn-rate` | Spending pace projects an overspend | quarter through period |
| `tracking-lapsed` | No expense recorded in 5 days with a live budget | a budget and one expense |
| `repeat-spending` | One description is the largest repeat cost | 8 expenses, 4 matching |
| `unused-module` | A selected module still empty after 14 days | 14 days |

A rule that throws is caught, logged and skipped. One broken rule can never
take the dashboard down, and the smoke test checks that.

## Tone

Several of these tell the user something unflattering: that they
systematically finish late, that their priorities have stopped meaning
anything, that they took on four habits and are failing all four. They are
written to be direct about the finding and useful about the fix, without
softening the finding into uselessness or turning it into criticism.

The `habit-target-too-high` rule is the clearest example. It suggests lowering
a target rather than trying harder, because a target nobody reaches stops
being information and becomes a standing reminder of failure. A coach that
only ever says "keep going" is not worth having on the screen.

There is no streak-loss shaming, no notification pressure and no score. Those
are the mechanics that get productivity applications deleted, which is the
exact problem this product was written to solve.

## Backlog entries

The coach is new scope. It is not in the 46 story backlog. The nearest
existing story is US38, the adaptive dashboard, which covers reordering
modules by usage, not analysing content. These are the stories it should be
entered as:

| ID | Story | Pts | Priority |
|---|---|---|---|
| US47 | As a user, I can see insights about my own patterns so that I know what to change. | 5 | Should |
| US48 | As a user, I can dismiss an insight so that the application stops raising it. | 2 | Should |
| US49 | As a user, I can see the figures behind an insight so that I can judge whether it is right. | 2 | Should |
| US50 | As a user, I am told when there is not enough recorded for insights to be meaningful. | 2 | Could |

That is 11 points, taking the backlog to 143 and the per sprint target from 33
to about 36. Sprint 3 is the natural home, after US24 to US27 give the
expense rules enough to work with. US47 depends on US17 and US21, both of
which landed in Sprint 2.

Preconditions worth recording: US47 requires at least one module with recorded
history, and US48 requires US47.
