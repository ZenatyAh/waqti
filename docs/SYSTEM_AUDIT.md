# Baseline audit
Static Arabic RTL PWA. index.html contains state adoption, localStorage (waqti.v1), dialogs, Kanban, reminders, Pomodoro, prayer API/cache, report CSV, backup and auth. sw.js serves cached assets first. There is no application server, package pipeline, automated suite or MCP executable here. The two existing MCP assessments describe external systems. Live configuration, tenant identity and data are outside this review.

Supabase JS calls PostgREST for eight JSONB collections with owner RLS, (user_id,id) keys, tombstones and server timestamps. The SQL view sums raw session lengths by current task. Timers stay local. Schema inspection cannot establish which policies are installed.

## Confirmed from source
- stopTimer truncates 20,001 logs to 18,000. taskSpent reads a separate mutable counter. Session IDs are minted on stop. Reports bucket whole sessions by start and exclude carry-in. The SQL view also sums overlapping rows.
- Ordinary recurrence waits for completion then schedules only nextDue. Mandatory templates generate separately. Calendar excludes mandatory work and cannot project multiple dates. Reopening can delete untouched copies.
- Capacity displays subtract prayer minutes but do not validate saves or moves. Browser civil time is implicit. Projects use equality filters. Automatic goals count all matching completions since creation, ignoring end dates. Journal cleanup tests only text and mood.
- persist replaces a shared snapshot without checking other tabs. pullAll can repeat the same full timestamp page. Sync stamps dirty data at upload, uses unconditional upsert and can acknowledge divergent equal timestamps. Account changes reuse shared state. Offline writes depend on storage quota.
- Existing overdue review, archive flags, checklists (no independent timers), habits, CSV and reminders should remain available.

Hierarchy, flexible rules, explicit milestones, priority periods, structured reviews and richer lifecycle states are enhancements. No production incident or data loss is inferred from code paths alone.
