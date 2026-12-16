# Development verification

2026-12-16 on Node 26.14.0. No pre-existing test scripts were present.

| Command | Result | Scope |
| --- | --- | --- |
| npm test | Passed | Five engine tests, one PostgreSQL integration test and a Chromium workflow script |
| npm run lint | Passed | ESLint on combined application scripts and service worker using repository correctness rules |
| npm run typecheck | Passed | TypeScript checkJs on engine.js only |
| npm run build | Passed | Validated script inclusion and manifest, packaged 11 static assets into dist/ |
| git diff --check | Passed | Tracked patch whitespace |

Run npm ci from the repository. Set CHROME to an installed Chromium headless shell for npm test. The browser test intercepts all requests, supplies synthetic prayer data, suppresses the production configuration and blocks the worker for the first workflow. A second 375-pixel-wide browser context installs the v8 worker from dist/, disconnects, creates a task offline and checks that the task survives reload.

- tests/engine.test.cjs checks DST short and long days, cross-zone dates, week intervals, overrides, monthly gaps, pause, date bounds, duplicate and overlapping intervals, malformed ancestry, breaks, fixed overlap, prayer and productive ceiling.
- tests/migration.test.cjs uses PGlite with mocked auth.uid and two owners. It installs the baseline, seeds historical records, runs the migration twice, verifies row preservation and ledger isolation and rejects a cycle.
- tests/browser.cjs renders all eleven views. It exercises forms, child rollup, moving one future occurrence, goal date clipping, explicit milestone linkage, structured journal fields, mood cleanup and reload, a 20,001-session retry, legacy adoption, exceptions, weekday scheduling, fixed times, pause, stale updates and two tabs. Some setup and checks use in-page application functions.
- tests/check.cjs runs targeted static checks and assembles the deployable shell. The app still runs directly as static files.

These are isolated development results. No live PostgREST, hosted Auth, notification delivery, installed-PWA upgrades, MCP server, external prayer API, device matrix or production restore was tested. The browser UI remains dynamically typed.
