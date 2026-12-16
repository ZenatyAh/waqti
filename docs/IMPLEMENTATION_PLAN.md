# Implementation order
1. Keep a baseline copy and use synthetic fixtures. Preserve JSON envelopes, legacy IDs and raw sessions. Add civil date, ledger and hierarchy primitives.
2. Share a recurrence iterator across calendar and materialization. Check remaining work and fixed intervals before committing edits.
3. Connect existing Arabic forms, goals, journal, priority and report workflows to those primitives.
4. Harden tab and cloud writes, prepare additive migration and cache update.
5. Exercise deterministic fixtures, isolated browser workflows, static checks and shell packaging. Document operational gates, residual risks and rollback.
