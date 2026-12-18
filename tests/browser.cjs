const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const { context, p, errors } = await require('./fixture.cjs')(browser);
    assert.deepEqual(errors, []);
    await p.evaluate(() => {
      for (const view of [
        'board',
        'calendar',
        'projects',
        'journal',
        'settings',
        'goals',
        'habits',
        'reports',
        'badges',
        'pomo',
        'dashboard',
      ]) {
        UI.view = view;
        render();
      }
    });
    assert.deepEqual(errors, []);
    await p.evaluate(() => {
      UI.view = 'board';
      render();
      openProject();
    });
    await p.fill('#pName', 'جامعة');
    await p.click('#projForm button[type=submit]');
    await p.evaluate(() => openProject());
    await p.fill('#pName', 'علوم');
    await p.selectOption('#parent', { index: 1 });
    await p.click('#projForm button[type=submit]');
    await p.evaluate(() => openTask(null, { due: todayKey() }));
    await p.fill('#tTitle', 'دراسة');
    await p.selectOption('#tProject', { index: 2 });
    await p.selectOption('#tRepeat', 'daily');
    await p.fill('#tEst', '90');
    await p.click('#taskForm button[type=submit]');
    assert.equal(await p.evaluate(() => schedule(shift(todayKey(), 5)).length), 1);
    await p.evaluate(() => {
      UI.view = 'calendar';
      UI.calSel = shift(todayKey(), 5);
      render();
    });
    await p.click('[data-act=occurrence]');
    await p.fill('#tTitle', 'استثناء');
    await p.fill('#tDue', await p.evaluate(() => shift(todayKey(), 6)));
    await p.click('#taskForm button[type=submit]');
    assert.deepEqual(
      await p.evaluate(() => [5, 6, 7].map((n) => schedule(shift(todayKey(), n)).length)),
      [0, 2, 1],
    );
    assert.equal(
      await p.evaluate(() => {
        const x = S.tasks.find((t) => t.title === 'دراسة');
        const [parent, child] = S.projects;
        const now = +parseKey(todayKey());
        S.sessions.push({ i: '1', s: now - 1800000, e: now + 1800000, id: x.id });
        const g = { id: 'g', start: shift(todayKey(), -1), src: 'p:' + parent.id, measure: 'hours' };
        const total = projMinutes(parent.id);
        if (goalVal(g) !== 1 || goalVal({ ...g, start: todayKey() }) !== 0.5)
          throw Error('Incorrect goal clipping');
        x.status = 'done';
        x.doneAt = Date.now();
        x.goalId = 'g';
        const fail = goalVal({ ...g, measure: 'milestone' });
        x.milestone = true;
        const pass = goalVal({ ...g, measure: 'milestone' });
        S.settings.review = true;
        ensureDaily();
        save();
        UI.view = 'journal';
        render();
        return JSON.stringify([
          inside(child.id, parent.id),
          total,
          focusByDay()[todayKey()],
          fail,
          pass,
          reportData().focus,
        ]);
      }),
      JSON.stringify([true, 60, 30, 0, 1, 60]),
    );
    await p.click('.structured summary');
    await p.fill('#entryenergy', '4');
    await p.click('[data-act=j-mood][data-v="2"]');
    await p.click('[data-act=j-mood][data-v="2"]');
    assert.equal(await p.inputValue('#entryenergy'), '4');
    await p.fill('#jText', 'اليوم');
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [S.journal[todayKey()].fields.energy, S.journal[todayKey()].text]),
      ['4', 'اليوم'],
    );
    assert.ok(
      await p.evaluate(() => {
        const x = S.tasks.find((t) => t.title === 'دراسة');
        S.sync.snap.tasks[x.id] = hsh(x);
        x.title = 'local';
        try {
          mergeRemote('tasks', { id: x.id, data: { ...x, title: 'remote' }, updated_at: 'v2' });
        } catch {
          return x.title === 'local' && !!CLOUD.conflict;
        }
      }),
    );
    await p.evaluate(() => {
      CLOUD.conflict = null;
    });
    await p.evaluate(() => {
      UI.view = 'goals';
      render();
      openGoal();
    });
    await p.fill('#gName', 'دراسة أسبوعية');
    await p.fill('#gTarget', '30');
    await p.selectOption('#gSrc', { index: 1 });
    await p.selectOption('#gMeasure', 'hours');
    await p.selectOption('#gCycle', 'week');
    await p.click('#goalForm button[type=submit]');
    assert.equal(await p.evaluate(() => S.goals.at(-1).unit), 'ساعة');
    assert.deepEqual(
      await p.evaluate(() => {
        const x = S.tasks.find((t) => t.title === 'local');
        const old = S.sessions;
        const now = Date.now();
        S.sessions = Array.from({ length: 20000 }, (_, i) => ({
          i: 'old' + i,
          id: 'old',
          s: i * 2000,
          e: i * 2000 + 1000,
        }));
        const timer = { startedAt: now - 60000, i: 'retry', taskId: x.id };
        S.timer = timer;
        stopTimer(now);
        S.timer = timer;
        stopTimer(now);
        const answer = [S.sessions.length, S.sessions[0].i, taskSpent(x), remaining(x)];
        S.sessions = old;
        totals = null;
        save();
        return answer;
      }),
      [20001, 'old0', 60, 89],
    );
    assert.deepEqual(
      await p.evaluate(() => {
        const x = S.tasks.find((t) => t.title === 'local');
        const k = shift(todayKey(), 8);
        x.rule.paused = true;
        const paused = schedule(k).length;
        x.rule.paused = false;
        const v = schedule(k)[0];
        materialize(v);
        materialize(v);
        v.status = 'skipped';
        const legacy = adopt({
          journal: { '2021-01-01': { text: 'original' } },
          sessions: [{ s: 100, e: 500, id: 'a' }],
        });
        return [
          paused,
          schedule(k).length,
          plan(k).tasks.length,
          legacy.journal['2021-01-01'].text,
          !!legacy.sessions[0].i,
        ];
      }),
      [0, 1, 0, 'original', true],
    );
    assert.ok(
      await p.evaluate(async () => {
        const before = S;
        try {
          S = DEF();
          S.sync.owner = 'fixture';
          CLOUD.user = { id: 'fixture' };
          const x = newTask({ title: 'v1' });
          S.sync.snap.tasks[x.id] = hsh(x);
          S.sync.versions.tasks = { [x.id]: 'old' };
          x.title = 'v2';
          let expected;
          CLOUD.sb = {
            from: () => ({
              update() {
                return this;
              },
              eq(key, v) {
                if (key === 'updated_at') expected = v;
                return this;
              },
              select() {
                return { data: [] };
              },
            }),
          };
          try {
            await pushAll();
            return false;
          } catch {
            return expected === 'old' && dirtyList('tasks').ch.length === 1;
          }
        } finally {
          S = before;
          CLOUD.user = null;
          CLOUD.sb = null;
        }
      }),
    );
    await p.evaluate(() => {
      CLOUD.conflict = null;
      UI.view = 'calendar';
      render();
      openTask(null, { due: todayKey() });
    });
    await p.fill('#tTitle', 'Fixed');
    await p.fill('#beginTime', '18:00');
    await p.fill('#endTime', '21:00');
    await p.fill('#tRemind', '17:45');
    await p.selectOption('#tRepeat', 'weekly');
    await p.click('#advanced summary');
    await p.check('#wd3');
    await p.check('#wd0');
    await p.fill('#minutes0', '120');
    await p.selectOption('#period0', 'isha');
    await p.click('#taskForm button[type=submit]');
    assert.deepEqual(
      await p.evaluate(() => {
        const x = schedule('2026-12-20').find((t) => t.title === 'Fixed');
        return [x.est, x.period, x.remind, x.beginTime, x.endTime];
      }),
      [120, 'isha', '17:45', '18:00', '21:00'],
    );
    await p.evaluate(() => openTask(S.tasks.find((t) => t.title === 'Fixed').id));
    await p.selectOption('#scope', 'all');
    await p.click('#advanced summary');
    await p.check('#pauseRule');
    await p.click('#taskForm button[type=submit]');
    assert.ok(await p.evaluate(() => !schedule('2026-12-20').some((t) => t.title === 'Fixed')));
    assert.ok(
      await p.evaluate(async () => {
        const original = S,
          oldCloud = { ...CLOUD };
        try {
          const tables = Object.fromEntries(COLS.map((c) => [c, new Map()]));
          let revision = 0;
          CLOUD.user = { id: 'fixture' };
          CLOUD.sb = {
            from(c) {
              const db = tables[c],
                predicates = {};
              let update, inserts;
              return {
                insert(batch) {
                  inserts = batch;
                  return this;
                },
                update(row) {
                  update = row;
                  return this;
                },
                eq(name, v) {
                  predicates[name] = v;
                  return this;
                },
                gte() {
                  return this;
                },
                order() {
                  return this;
                },
                range(a, b) {
                  return { data: structuredClone([...db.values()].slice(a, b + 1)) };
                },
                select() {
                  if (!inserts && !update) return this;
                  const data = [];
                  for (const row of inserts || [update]) {
                    const prev = db.get(row.id);
                    if (inserts && prev) return { error: { code: '23505' } };
                    if (update && prev?.updated_at !== predicates.updated_at) continue;
                    const saved = { ...structuredClone(row), updated_at: String(++revision) };
                    db.set(row.id, saved);
                    data.push(saved);
                  }
                  return { data };
                },
              };
            },
          };
          const device = () => {
            S = DEF();
            S.sync.owner = 'fixture';
          };
          device();
          const t = newTask({ title: 'School', due: todayKey() });
          S.settings.breaks = { [todayKey()]: [{ id: 'test', start: '14:30', end: '14:45' }] };
          S.sessions.push({ i: 'timer1', id: t.id, s: 1000, e: 62000 });
          await pushAll();
          await pushAll();
          const first = S;
          device();
          await pullAll();
          if (breaksOn(todayKey())[0].id !== 'test' || S.sessions.length !== 1) return false;
          taskById(t.id).title = 'updated';
          await pushAll();
          S = first;
          await pullAll();
          return (
            taskById(t.id).title === 'updated' &&
            tables.sessions.size === 1 &&
            dirtyList('tasks').ch.length === 0
          );
        } finally {
          S = original;
          Object.assign(CLOUD, oldCloud);
        }
      }),
    );
    await p.evaluate(() => openTask());
    const tab = await context.newPage();
    await tab.goto('https://waqti.test/');
    await tab.evaluate(() => {
      newTask({ title: 'other tab' });
      save();
    });
    await p.waitForSelector('#tabConflict', { state: 'attached' });
    assert.ok(
      await p.evaluate(
        () => !persist() && JSON.parse(localStorage.getItem(KEY)).tasks.some((t) => t.title === 'other tab'),
      ),
    );
    assert.deepEqual(errors, []);
    console.log('browser workflows passed');
    const installed = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const assets = new Set(fs.readdirSync('dist', { recursive: true }));
    let offline = false;
    await installed.route('**/*', (route) => {
      const url = new URL(route.request().url()),
        file = url.pathname.slice(1) || 'index.html';
      if (offline || url.host !== 'waqti.test' || !assets.has(file)) return route.abort();
      return route.fulfill({
        contentType: file.endsWith('.css')
          ? 'text/css'
          : file.endsWith('.js')
            ? 'text/javascript'
            : file.endsWith('.html')
              ? 'text/html'
              : file.endsWith('.png')
                ? 'image/png'
                : 'application/manifest+json',
        body: file === 'config.js' ? '' : fs.readFileSync('dist/' + file),
      });
    });
    const mobile = await installed.newPage();
    mobile.on('pageerror', (err) => errors.push(err.message));
    mobile.setDefaultTimeout(5000);
    await mobile.goto('https://waqti.test/');
    await mobile.waitForFunction(() => navigator.serviceWorker.controller);
    assert.ok(await mobile.evaluate(() => caches.has('waqti-v9')));
    offline = true;
    await installed.setOffline(true);
    await mobile.evaluate(() => {
      UI.view = 'board';
      render();
      openTask();
    });
    await mobile.fill('#tTitle', 'offline edit');
    await mobile.click('#taskForm button[type=submit]');
    await mobile.reload();
    assert.ok(await mobile.evaluate(() => S.tasks.some((t) => t.title === 'offline edit')));
    assert.deepEqual(errors, []);
    console.log('installed shell and offline reload passed');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
