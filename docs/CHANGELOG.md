# Planning and integrity changes

Development baseline f347c09. No live release, credential changes or database writes.

| Workflow | Before | Current behavior |
| --- | --- | --- |
| Projects | Direct equality | Parent selection, breadcrumb names, descendant filtering, cycle checks and subtree totals. Archive retains references. |
| Recurrence | Completion triggers a single next date | Projection uses calendar dates independent of completion. Daily, selected weekly days and monthly rules support intervals, inclusive end, pause, weekday minutes and periods. |
| Calendar | Month and incomplete day list | Month warnings, selected day, optional week agenda, fixed times, duration and editable forecasts. The original slot ID survives a move. |
| Capacity | Displayed a prayer reserve | Save and move checks consider working bounds, breaks, remaining estimates, fixed reservations, tracked minutes and deadlines. Confirmation can override warnings. |
| Time | Counter plus truncated log | One interval ledger, timer ID minted at start, clipping at date boundaries, no automatic truncation. |
| Goals | Manual and completion counts | Hours, marked and linked milestones, attended completed sessions, habit days, manual and completion units with dates and cycles. |
| Journal | Mood and free text | Optional daily fields, editable activity summaries and weekly/monthly review ranges. |
| Task lifecycle | Four columns | Additional inactive states grouped under later. Existing overdue review stays available. |
| Priorities and reports | Three priority labels and presets | P0–P3, active project and date window, weekly and daily insights, range and task filters, commitment forecast. |
| Sync | Blind upsert and whole-tab overwrite | Conditional timestamp updates, insert-only new rows, explicit divergent document review and stale-tab protection. |

## Where to start

In الإعدادات open التخطيط والمراجعة. Set location and matching time zone, daily minutes and breaks. Enable journal fields as needed. In المشاريع choose a parent. In a task, use the due date as first occurrence, choose weekly and expand خيارات التكرار والفترات. Select the applicable weekdays. For one exception open its date in التقويم. To pause or revise the rule choose السلسلة والنسخ المقبلة. For a milestone, link the task to the goal, mark it as a milestone and complete it. For attendance also mark actual attendance. Use the existing task as the timer target when working toward multiple objectives.

## Implementation map

- index.html retains the Arabic shell, local data adoption, controls, timer, Kanban, prayer, goals, dashboard and report integration.
- engine.js implements civil time, intervals, ancestry, recurrence and capacity. planner.js bridges these functions to app state. views.js contains additional forms, agenda, summaries and filters.
- sync.js handles snapshots, pulls, conditional writes, tab changes and conflict resolution. sw.js versions and caches the shell and limits cleanup to Waqti caches.
- supabase/migrations/001_planning.sql adds a hierarchy guard and invoker-rights ledger. The original schema and raw view remain intact.
- tests/, package.json and package-lock.json provide development-only checks. .gitignore excludes build and dependency output.

See [audit](SYSTEM_AUDIT.md), [plan](IMPLEMENTATION_PLAN.md), [test results](TEST_REPORT.md), [limitations](KNOWN_LIMITATIONS.md) and [deployment and rollback](DATA_MIGRATION_GUIDE.md).
