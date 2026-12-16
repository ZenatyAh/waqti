# Migration, deployment and recovery

## Scope and backup

No production system was contacted for migration. Development used a local copy of the original HTML, worker and schema and synthetic fixtures. A source snapshot cannot recover user data.

1. Before deployment, stop timers and close extra tabs. Export each device's local JSON using الإعدادات. Retain unsynced exports separately. Confirm the export parses and compare IDs, session counts, first and last timestamps and several journal days. Store backups encrypted outside the repository.
2. With authorized database access take a provider snapshot or logical backup including all eight tables, tombstones, permissions, policies, triggers, views and account mappings. Record the release, time and row counts per collection. Restore to a disposable environment and verify access boundaries with two test users before proceeding.
3. Retain the prior complete static release and configuration securely. Check live Supabase Auth and REST availability, RLS, unique owner keys and the server timestamp triggers. Resolve any issues flagged by the separate MCP assessment before enabling external access.

## Compatibility

waqti.v1 remains the storage key. JSON additions are optional. Top-level projects need no parent. Tasks retain IDs, checklist and historical completion data. New rules store base fields, overrides and dates on the owner. Occurrences use the series root and original civil date with ~ or the legacy mandatory @ separator. Existing nextId chains project from their last member. Skips retain an occurrence. Project, task and goal links use IDs. Session i remains the database record key. Counter-only history cannot be placed on a calendar.

First adoption converts matching legacy snapshot fingerprints, clears incremental cursors and pulls server versions again. Unconfirmed edits remain dirty. Older clients do not understand new states, exceptions or rules. Avoid running multiple release generations against the same account.

## Staging and release

1. Use a staging copy. For a fresh PostgreSQL 15+ Supabase installation run supabase/schema.sql first. For an existing installation verify the matching baseline. Apply supabase/migrations/001_planning.sql as a transaction. No data backfill is required. The optional view public.waqti_ledger clips overlaps by owner. Its project_id is the stored session snapshot. The application uses the current task project when available. Legacy report_task_time remains raw.
2. Compare raw rows and tombstones with the baseline. Verify RLS for two owners, rejection of a project cycle, an offline edit, competing version updates, projection across midnight, retries and recovery from an interrupted upload. Check existing API and MCP consumers independently. Do not grant additional access for this migration.
3. Run npm ci, npm test with CHROME pointing to a compatible Chromium executable, npm run lint, npm run typecheck and npm run build. Inspect dist/ against the shell manifest. Keep the approved public configuration. Publish only dist/ as a single HTTPS release after staging sign-off. Never upload exports, database keys or the entire working tree.
4. Verify the v8 worker, offline reload, authentication, synchronization status and saved sample data. Monitor conditional-write failures and quota errors. If devices diverge, save both exports before choosing a document version in settings.

## Rollback

Stop writes and capture fresh backups first. Prefer rolling forward if new-format records have been created. Revert the complete static bundle together, update the worker cache version to a new value and close old tabs. Keep old clients disconnected from new-format data until compatibility is checked. Preserve added JSON fields and all logs.

The additive SQL may stay installed. If no consumer depends on it and removal is authorized, run the following in a reviewed maintenance window.

~~~sql
begin;
drop trigger if exists waqti_tree on public.projects;
drop function if exists public.waqti_tree_guard();
drop view if exists public.waqti_ledger;
commit;
~~~

Restore damaged data to an isolated database first. Reconcile missing rows by owner and stable ID with post-release exports before any authorized production repair. Never replace a live database or browser state wholesale with an earlier export.
