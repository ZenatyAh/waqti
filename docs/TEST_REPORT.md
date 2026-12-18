# Development verification

2026-12-18. Tested in isolated Chromium and embedded PostgreSQL with synthetic data.

| Command | Result | Scope |
| --- | --- | --- |
| npm test | Passed | Six engine tests, one PostgreSQL integration test, browser workflow and layout suites |
| npm run lint | Passed | ESLint on combined application scripts and service worker using repository correctness rules |
| npm run typecheck | Passed | TypeScript checkJs on engine.js only |
| npm run build | Passed | Validated script inclusion and manifest, packaged 21 static assets into dist/ |
| git diff --check | Passed | Tracked patch whitespace |

Run npm ci from the repository. Set CHROME to an installed Chromium headless shell for npm test. tests/fixture.cjs intercepts browser requests, supplies synthetic prayer data, suppresses the production configuration and blocks the worker for the first workflow. A second 375-pixel-wide browser context installs the v9 worker from dist/, disconnects, creates a task offline and checks that the task survives reload.

- tests/engine.test.cjs checks DST short and long days, cross-zone dates, week intervals, overrides, monthly gaps, pause, date bounds, duplicate and overlapping intervals, malformed ancestry, breaks, fixed overlap, prayer and productive ceiling.
- tests/migration.test.cjs uses PGlite with mocked auth.uid and two owners. It installs the baseline, seeds historical records, runs the migration twice, verifies row preservation and ledger isolation and rejects a cycle.
- tests/browser.cjs renders all eleven views. It exercises forms, child rollup, moving one future occurrence, goal date clipping, explicit milestone linkage, structured journal fields, mood cleanup and reload, a 20,001-session retry, legacy adoption, exceptions, weekday scheduling, fixed times, pause, stale updates and two tabs. Some setup and checks use in-page application functions.
- tests/layout.cjs checks 16 view and mode combinations at 320, 375, 768, 1024 and 1440 pixels in light and dark themes. All 160 checks passed. It tests five navigation buttons, viewport overflow and offscreen elements outside intentionally scrollable report tables. It also checks four forms at four widths, RTL mixed text, sidebar collapse, theme persistence, normal and Pomodoro timers, checklist updates, task completion, project tabs, area and status persistence, quick entry, search, list editing, breaks and a cancelled week drag. Set SHOTS=1 to capture synthetic screenshots in /tmp.
- The mocked sync round trip transfers a task, a break and a session between two states, retries the upload and checks that a remote change reaches the first state. A separate rejected write retains its dirty flag. These tests avoid production endpoints.
- tests/check.cjs runs targeted static checks and assembles the deployable shell. The app still runs directly as static files.

These are isolated development results. No live PostgREST, hosted Auth, notification delivery, installed-PWA upgrades, MCP server, external prayer API, device matrix or production restore was tested. The browser UI remains dynamically typed.
