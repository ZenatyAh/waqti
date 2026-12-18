const { chromium } = require('playwright-core');

const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const { p, errors } = await require('./fixture.cjs')(browser);
    await p.evaluate(async () => {
      if (S.tasks.length) throw Error('Fresh account must be empty');
      S.settings.theme = 'dark';
      S.settings.locSet = true;
      S.settings.review = true;
      S.projects.push({ id: 'work', name: 'علوم البيانات · Data Science', color: 1, area: 'الجامعة' });
      const titles = [
        'مراجعة نموذج التصنيف ML',
        'تحضير العرض التقديمي',
        'تمارين اللغة الإنجليزية',
        'كتابة ملخص المحاضرة',
        'مراجعة أهداف الأسبوع',
        'مراجعة مشروع PostgreSQL 16 – Sprint #25',
      ];
      titles.forEach((title, i) =>
        newTask({
          title,
          projectId: 'work',
          due: todayKey(),
          period: i === 0 ? 'dhuhr' : '',
          prio: ['urgent', 'high', 'normal'][i % 3],
          est: i === 0 ? 45 : 20,
          beginTime: i === 1 ? '17:00' : '',
          endTime: i === 1 ? '17:30' : '',
          subs: [{ t: 'مراجعة النتائج', d: false }],
        }),
      );
      newTask({ title: 'تقرير Project-2026-' + 'W'.repeat(65), due: shift(todayKey(), 1) });
      S.goals.push({ name: 'التركيز الأسبوعي', id: 'g1', src: 'p:work', measure: 'hours', target: 10 });
      S.habits.push({ name: 'قراءة', id: 'h', done: {} });
      ensureDaily();
      save();
      render();
      await document.fonts.ready;
    });
    await p.waitForTimeout(300);
    const bad = [];
    for (const width of [1440, 1024, 768, 375, 320]) {
      await p.setViewportSize({ width, height: 900 });
      for (const theme of ['dark', 'light']) {
        await p.evaluate((theme) => {
          S.settings.theme = theme;
          render();
        }, theme);
        await p.waitForTimeout(220);
        for (const v of [
          'dashboard',
          'board',
          'list',
          'projects',
          'details',
          'calendar',
          'week',
          'month',
          'more',
          'goals',
          'habits',
          'reports',
          'journal',
          'settings',
          'badges',
          'pomo',
        ]) {
          const info = await p.evaluate((v) => {
            UI.view = { week: 'calendar', month: 'calendar', list: 'board', details: 'projects' }[v] || v;
            UI.mode = ['week', 'month'].includes(v) ? v : 'day';
            UI.project = v === 'details' ? 'work' : null;
            UI.layout = v === 'list' ? 'list' : 'board';
            UI.scope = 'all';
            UI.fpanel = true;
            render();
            if (UI.view === 'settings')
              document.querySelectorAll('details').forEach((el) => (el.open = true));
            const w = innerWidth;
            return {
              nav: document.querySelectorAll('#nav button').length,
              scroll: document.body.scrollWidth - w,
              issues: [...document.querySelectorAll('body *')]
                .filter((el) => {
                  const r = el.getBoundingClientRect();
                  return r.width > 0 && (r.left < -1 || r.right > w + 1) && !el.closest('.tblwrap');
                })
                .slice(0, 5)
                .map((el) => el.tagName + '.' + el.className),
            };
          }, v);
          if (info.nav !== 5 || info.scroll > 1 || info.issues.length) bad.push([width, theme, v, info]);
          if (process.env.SHOTS && [1440, 375].includes(width))
            await p.screenshot({ path: '/tmp/w-' + width + '-' + theme + '-' + v + '.png' });
        }
      }
    }
    await p.setViewportSize({ width: 1280, height: 840 });
    await p.evaluate(() => {
      UI.view = 'dashboard';
      UI.project = null;
      UI.scope = 'current';
      render();
    });
    await p.click('[data-act=fold]');
    assert.ok(await p.locator('body').evaluate((b) => b.classList.contains('folded')));
    await p.click('[data-act=theme]');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem(KEY)).settings.theme), 'dark');
    await p.click('.hero [data-act=focus]');
    assert.equal(await p.locator('#nav').isVisible(), false);
    await p.click('[data-act=focusTimer]');
    const id = await p.evaluate(() => {
      S.timer.startedAt -= 65000;
      return S.timer.taskId;
    });
    await p.click('[data-act=focusTimer]');
    await p.check('[data-change=focusSub]');
    assert.ok(await p.evaluate((id) => taskById(id).subs[0].d && taskSpent(taskById(id)) === 65, id));
    await p.click('[data-act=focusType][data-v=pomo]');
    await p.click('[data-act=pomo-toggle]');
    assert.equal(await p.evaluate(() => S.timer.by), 'pomo');
    await p.click('[data-act=pomo-toggle]');
    await p.click('[data-act=focusDone]');
    assert.equal(await p.evaluate((id) => taskById(id).status, id), 'done');
    await p.click('#nav [data-v=calendar]');
    await p.click('[data-key=mode][data-v=day]');
    await p.click('[data-act=breakEdit]');
    await p.fill('#restStart', '13:00');
    await p.fill('#restEnd', '13:15');
    await p.click('#breakForm .primary');
    assert.equal(await p.locator('.timeRow.rest').count(), 1);
    await p.click('[data-key=mode][data-v=week]');
    const day = await p.evaluate(() => todayKey());
    const next = await p.evaluate(() => shift(todayKey(), 1));
    await p.dragAndDrop('[data-dropday="' + day + '"] .weekTask', '[data-dropday="' + next + '"]');
    assert.equal(await p.inputValue('#tDue'), next);
    await p.click('[data-act=dlg-close]');
    await p.click('#nav [data-v=board]');
    await p.fill('#quickTitle', 'مراجعة TypeScript');
    await p.press('#quickTitle', 'Enter');
    await p.fill('#searchQ', 'typescript');
    assert.equal(await p.locator('#cols .compact').count(), 1);
    await p.click('[data-key=layout][data-v=list]');
    await p.click('.taskOpen');
    await p.fill('#tTitle', 'تعديل TypeScript');
    await p.click('#taskForm button[type=submit]');
    assert.ok(
      await p
        .locator('.taskOpen')
        .innerText()
        .then((x) => x.includes('تعديل')),
    );
    await p.click('#nav [data-v=projects]');
    await p.click('[data-act=proj-edit]');
    await p.fill('#area', 'التطوير');
    await p.selectOption('#stage', 'deferred');
    await p.click('#projForm button[type=submit]');
    await p.click('[data-act=detail]');
    for (const key of ['tasks', 'activity', 'milestones', 'overview'])
      await p.click('[data-key=projectTab][data-v=' + key + ']');
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        document.documentElement.dataset.theme,
        S.projects[0].stage,
        S.projects[0].area,
        breaksOn(todayKey()).length,
      ]),
      ['dark', 'deferred', 'التطوير', 1],
    );
    for (const width of [320, 375, 768, 1280]) {
      await p.setViewportSize({ width, height: 740 });
      for (const [fn, dialog] of [
        ['openTask', 'dlg'],
        ['openGoal', 'gdlg'],
        ['openHabit', 'hdlg'],
        ['openProject', 'pdlg'],
      ]) {
        const overflow = await p.evaluate(
          ([fn, id]) => {
            window[fn]();
            const form = document.querySelector('#' + id + ' form');
            form.querySelectorAll('details').forEach((el) => (el.open = true));
            const extra = form.scrollWidth - form.clientWidth;
            form.closest('dialog').close();
            return extra;
          },
          [fn, dialog],
        );
        if (overflow > 1) bad.push([width, dialog, overflow]);
      }
    }
    assert.deepEqual(errors, []);
    if (bad.length) console.log(JSON.stringify(bad.slice(0, 8)));
    assert.equal(bad.length, 0);
    console.log('160 layout checks passed');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
