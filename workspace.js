'use strict';
Object.assign(IC, {
  gear: '<path d="M10 3h4l.6 2.2 2.2 1.3 2.2-.6 2 3.5-1.6 1.6v2l1.6 1.6-2 3.5-2.2-.6-2.2 1.3L14 21h-4l-.6-2.2-2.2-1.3-2.2.6-2-3.5L4.6 13v-2L3 9.4l2-3.5 2.2.6 2.2-1.3Z"/><circle cx="12" cy="12" r="3"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  side: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>',
  moon: '<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  focus: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  today: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  flag: '<path d="M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0"/>',
  alert: '<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.1"/>',
  cup: '<path d="M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm14 1h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2"/>',
});
const primaryViews = [
  ['dashboard', 'اليوم', 'today'],
  ['calendar', 'التخطيط', 'cal'],
  ['projects', 'المشاريع', 'folder'],
  ['board', 'المهام', 'list'],
  ['more', 'المزيد', 'more'],
];
const otherViews = [
  ['habits', 'العادات', 'habit', 'سجل العادات والاستمرارية'],
  ['goals', 'الأهداف', 'goal', 'مقاييس الإنجاز والساعات'],
  ['journal', 'المذكرة', 'book', 'تدوين اليوم والمراجعات'],
  ['reports', 'التقارير', 'report', 'توزيع الوقت ومراجعة الأسبوع'],
  ['badges', 'الإنجازات', 'award', 'شارات التقدّم'],
  ['settings', 'الإعدادات', 'gear', 'المظهر والصلاة والمزامنة'],
];
Object.assign(UI, {
  badgeScope: 'all',
  stage: '',
  goalScope: 'all',
  scope: 'current',
  group: 'none',
  sort: 'priority',
  layout: 'board',
  mode: 'day',
  projectTab: 'overview',
  focusType: 'normal',
  folded: !stale && localStorage.getItem('waqti.fold') === '1',
});
const titleOf = (v) => [...primaryViews, ...otherViews].find((x) => x[0] === v)?.[1];
const bidi = (s) => `<bdi dir="auto">${esc(s)}</bdi>`;
const projectName = (t) => (projById(t?.projectId) ? projectLabel(projById(t.projectId)) : '');
const smallButton = (action, icon, label, extra = '') =>
  `<button type="button" class="iconbtn" data-act="${action}" ${extra} title="${esc(label)}" aria-label="${esc(label)}">${ic(icon, 19)}</button>`;
const tabs = (key, choices) =>
  `<div class="switcher">${choices.map(([v, label]) => `<button data-act="tab" data-key="${key}" data-v="${v}" aria-pressed="${UI[key] === v}">${label}</button>`).join('')}</div>`;
const addButton = (k = '') =>
  `<button class="btn primary" data-act="task-new" data-due="${k}">${ic('plus')} مهمة جديدة</button>`;
const blank = (label) => `<p class="empty">${label}</p>`;
const bar = (n) => `<div class="meter"><i style="width:${Math.min(100, n)}%"></i></div>`;
const navLink = (v, label) =>
  `<button class="link" data-act="nav" data-v="${v}">${label} ${ic('left', 14)}</button>`;
const priorityTag = (t) =>
  `<span class="rank r${PO[t.prio] ?? 2}" title="${esc(PRIOS[t.prio])}">P${PO[t.prio] ?? 2}</span>`;
const section = (label, body, aside = '') =>
  `<section class="panel"><div class="sec-h"><h3>${label}</h3>${aside}</div>${body}</section>`;
const tickTask = (t) =>
  `<button class="tick ${t.status === 'done' ? 'on' : ''}" data-act="task-status" data-st="${t.status === 'done' ? 'todo' : 'done'}" data-id="${esc(t.id)}" aria-label="${t.status === 'done' ? 'إرجاع' : 'إنجاز'} ${esc(t.title)}">${ic('check', 14)}</button>`;
const compareTasks = (a, b) =>
  PO[a.prio] - PO[b.prio] ||
  (a.deadline || a.due || 'z').localeCompare(b.deadline || b.due || 'z') ||
  a.created - b.created;
function renderNav() {
  const key = primaryViews.some(([k]) => k === UI.view) ? UI.view : 'more';
  document.body.classList.toggle('folded', UI.folded);
  document.body.dataset.view = UI.view;
  $('#brand').innerHTML =
    `<svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" stroke="currentColor" stroke-width="3" fill="none" stroke-dasharray="81 14" transform="rotate(-52 18 18)"/><path d="M18 9v10l6 3M25 7l3 3 6-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>وقتي</span>${smallButton('fold', 'side', UI.folded ? 'توسيع القائمة' : 'طي القائمة')}`;
  $('#nav').innerHTML = primaryViews
    .map(
      ([v, label, icon]) =>
        `<button data-act="nav" data-v="${v}" aria-label="${label}" title="${label}" ${v === key ? 'class="on" aria-current="page"' : ''}>${ic(icon, 21)}<span>${label}</span></button>`,
    )
    .join('');
  $('#railFoot').innerHTML =
    `<button class="btn" data-act="focus" aria-label="وضع التركيز">${ic('focus')}<span>وضع التركيز</span></button>`;
}
function renderTop() {
  const np = nextPrayer(new Civil()),
    dark = document.documentElement.dataset.theme === 'dark';
  const prayer = np
    ? `${ic('moon', 17)}<span>${esc(np.name)} <bdi>${fmtClock(np.t)}</bdi></span><span class="muted countdown">بعد <b class="num" data-live="next"></b></span>`
    : TS.loading
      ? 'جارٍ تحميل المواقيت…'
      : 'تحديث المواقيت';
  const cloud = SAVE_ERR ? 'تعذّر الحفظ' : CLOUD.on ? CLOUD_LBL[CLOUD.state] : 'حفظ محلي';
  const running = S.timer || S.pomo.running;
  $('#top').innerHTML =
    `<button class="prayerNext" data-act="${np ? 'todayPlan' : 'retry-times'}">${prayer}</button><div class="tools">${running && UI.view !== 'dashboard' ? `<button class="link" data-act="focus">${ic('timer')} <b class="num" data-live="${S.pomo.running ? 'pomo' : 'timer-top'}"></b></button>` : ''}<button class="statusDot ${SAVE_ERR || CLOUD.state === 'err' ? 'error' : ''}" data-act="nav" data-v="settings" title="${esc(cloud)}" aria-label="${esc(cloud)}"><i></i><span>${esc(cloud)}</span></button>${smallButton('theme', dark ? 'sun' : 'moon', 'تبديل المظهر')}${smallButton('nav', 'gear', 'الإعدادات', 'data-v="settings"')}</div>`;
  updateLive(Date.now());
}
function viewMore() {
  return `<header class="pagehead"><h2>المزيد</h2></header><div class="moreGrid">${otherViews.map(([v, label, icon, desc]) => `<button class="panel" data-act="nav" data-v="${v}"><i>${ic(icon, 23)}</i><span><strong>${label}</strong><small>${desc}</small></span>${ic('left')}</button>`).join('')}</div><button class="btn" data-act="focus">${ic('focus')} وضع التركيز</button>`;
}
function decorateView() {
  if (UI.view === 'journal' && $('.structured')) {
    const reviews = $('.structured');
    reviews.open = !!UI.structured;
    reviews.ontoggle = () => (UI.structured = reviews.open);
  }
  if (otherViews.some(([v]) => v === UI.view))
    $('#view').insertAdjacentHTML('afterbegin', navLink('more', 'المزيد'));
  if (UI.view === 'goals' && $('.projgrid') && !$('.projgrid').children.length)
    $('.projgrid').innerHTML = blank('لا أهداف في هذه المجموعة');
  if (UI.view === 'badges' && !$('.bgrid').children.length)
    $('.bgrid').innerHTML = blank('لا شارات في هذه المجموعة');
  if (UI.view === 'settings')
    $$('.sgroup,#view>.planning:has(#limitMin)').forEach((el, i) => {
      const heading = el.querySelector('h3');
      if (!heading) return;
      const box = document.createElement('details');
      box.className = 'panel settingsBox';
      box.open = i === 0 || UI.openSettings?.includes(i);
      box.innerHTML = `<summary>${heading.textContent}</summary>`;
      heading.remove();
      el.replaceWith(box);
      box.append(el);
      box.ontoggle = () => {
        UI.openSettings = $$('.settingsBox').flatMap((x, n) => (x.open ? [n] : []));
      };
    });
  if (UI.view === 'dashboard')
    $$('#view details[id]').forEach((x) => {
      x.open = !!UI[x.id];
      x.ontoggle = () => (UI[x.id] = x.open);
    });
}
ACT.fold = () => {
  UI.folded = !UI.folded;
  localStorage.setItem('waqti.fold', +UI.folded);
  renderNav();
};
ACT.theme = () => {
  S.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  save();
  render();
};
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  applyTheme();
  renderTop();
});
ACT.tab = (b) => {
  const { key, v } = b.dataset;
  if (key === 'scope') UI.q = '';
  UI[key] = v;
  render();
  $('#view [data-key="' + key + '"][aria-pressed=true]')?.focus({ preventScroll: true });
};
ACT.nav = (b) => {
  UI.view = b.dataset.v;
  UI.project = null;
  if (UI.view === 'board' && UI.proj !== 'all' && UI.proj !== 'none' && !projById(UI.proj)) UI.proj = 'all';
  if (UI.view === 'journal') UI.jday = '';
  render();
  window.scrollTo(0, 0);
  $('#view').focus({ preventScroll: true });
};
ACT.todayPlan = () => {
  UI.mode = 'day';
  UI.view = 'calendar';
  UI.calSel = UI.calM = '';
  render();
  window.scrollTo(0, 0);
};
function ordered(k) {
  const now = new Civil(),
    cp = currentPeriod(now)?.k,
    minute = now.getHours() * 60 + now.getMinutes();
  const score = (t) => {
    if (t.id === S.timer?.taskId) return -5;
    if (t.beginTime && clockMin(t.beginTime) <= minute && clockMin(t.endTime) > minute) return -4;
    if (t.status === 'doing') return -3;
    if (t.beginTime) return clockMin(t.beginTime) >= minute ? clockMin(t.beginTime) : 1441;
    if (t.period === cp) return -2;
    return 0;
  };
  return plan(k).tasks.sort((a, b) => score(a) - score(b) || compareTasks(a, b));
}
function currentCard(t, next) {
  const running = S.timer || S.pomo.running;
  const resting = S.pomo.running && S.pomo.mode !== 'work';
  const name = resting ? MODES[S.pomo.mode] : t ? bidi(t.title) : running ? 'تركيز عام' : 'جلسة تركيز حرة';
  const time = t ? taskSpent(t) : 0;
  const marks = Array.from(
    { length: 60 },
    (_, i) =>
      `<path d="M90 6v${i % 5 ? 5 : 10}" transform="rotate(${6 * i} 90 90)" opacity="${i % 5 ? '.36' : '.9'}"/>`,
  ).join('');
  return `<section class="hero"><div class="heroText"><div class="eyebrow"><i></i> ${running ? 'قيد التنفيذ' : t ? 'المهمة الحالية' : 'مساحة التركيز'}</div><h2>${name}</h2><p>${t ? bidi(projectName(t) || catName(t.cat)) + ' · ' + fmtMin(t.est || 0) + ' متوقعة' : running ? 'جلسة جارية' : 'ابدأ المؤقت أو أضف مهمة إلى جدولك.'}</p>
 <div class="actions"><button class="btn primary" data-act="${running ? (S.pomo.running ? 'pomo-toggle' : 'timer-stop') : t ? 'task-timer' : 'general'}" data-id="${esc(t?.id)}">${ic(running ? 'pause' : 'play', 16)}${running ? 'إيقاف مؤقت' : 'بدء التركيز'}</button>
 ${t ? smallButton('task-done', 'check', 'إنهاء المهمة', `data-id="${esc(t.id)}"`) : ''}<button class="btn" data-act="focus" data-id="${esc(t?.id)}">${ic('focus', 17)} وضع التركيز</button></div></div>
 <div class="dial"><svg viewBox="0 0 180 180" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">${marks}<circle cx="90" cy="90" r="69" opacity=".14"/><circle cx="90" cy="90" r="69" pathLength="100" data-live="progress" data-id="${esc(t?.id)}" stroke-width="3" stroke-dasharray="${t?.est ? Math.min(100, (time / 60 / t.est) * 100) : 0} 100" transform="rotate(-90 90 90)"/></svg><div><b class="num" data-live="${S.pomo.running ? 'pomo' : t ? 'task' : 'timer-top'}" data-id="${esc(t?.id)}">${fmtDur(time)}</b><small>${S.pomo.running ? MODES[S.pomo.mode] : 'وقت التركيز'}</small></div></div>
 ${next ? `<button class="nextLine" data-act="task-edit" data-id="${esc(next.id)}">${ic('skip', 16)} التالية <strong>${bidi(next.title)}</strong> ${ic('left', 16)}</button>` : ''}</section>`;
}
ACT.general = () => {
  startTimer('', 'task');
  render();
};
function viewDashboard() {
  const k = todayKey(),
    p = plan(k),
    queue = ordered(k);
  const ready = queue.filter((x) => !isOverdue(x) || x.status === 'doing');
  const t = S.timer ? taskById(S.timer.taskId) : S.pomo.running ? null : ready[0],
    next = ready.find((x) => x.id !== t?.id);
  const ranked = ready.slice().sort(compareTasks).slice(0, 3);
  const done = S.tasks.filter((x) => !x.ex && !x.daily && x.doneAt && dkey(new Civil(x.doneAt)) === k);
  const count = done.length + queue.length,
    free = Math.max(0, p.available - p.planned);
  const repeats = schedule(k).filter((x) => x.must || x.rule || x.seriesId || x.tplId);
  const habits = S.habits.filter((h) => !h.archived);
  const log = S.log[k] || {};
  const priorities = ranked
    .map(
      (x) =>
        `<div class="priorityTask">${tickTask(x)}<button data-act="task-edit" data-id="${esc(x.id)}">${bidi(x.title)}</button>${priorityTag(x)}</div>`,
    )
    .join('');
  const total = [...queue, ...done].reduce((n, x) => n + (x.est || 0), 0);
  return `<header class="pagehead"><div><h2>اليوم</h2><p class="muted">${GF.format(new Civil())} · ${hijri(new Civil())}</p></div>${addButton(k)}</header>
 ${!S.settings.locSet ? `<div class="locationHint">${ic('pin', 15)} ${esc(S.settings.locName)} ${navLink('settings', 'ضبط الموقع')}</div>` : ''}
 ${S.tasks.some((x) => x.ex) ? '<div class="note">توجد أمثلة قديمة <button class="link" data-act="del-examples">حذف الأمثلة</button></div>' : ''}
 ${warningLine(p)}${overdueList().length ? `<button class="notice" data-act="late">${ic('flag')} ${overdueList().length} من المهام المتأخرة للمراجعة ${ic('left')}</button>` : ''}
 <div class="todayGrid">${currentCard(t, next)}
 <aside class="stack">${section('أولويات اليوم', priorities || blank(queue.length ? 'لا توجد أولويات إضافية' : 'ستظهر أهم مهامك هنا'), navLink('board', 'المهام'))}
 ${section(
   'ميزانية الوقت',
   `<div class="numbers">${[
     ['المخطط', total],
     ['المسجّل', p.actual],
     ['المتاح', free],
   ]
     .map(([l, v]) => `<div><small>${l}</small><b>${fmtMin(v)}</b></div>`)
     .join(
       '',
     )}</div>${bar((100 * p.planned) / Math.max(1, p.available))}<small>متبقٍ للعمل ${fmtMin(p.planned)} من سعة ${fmtMin(p.available)}</small>`,
 )}
 <details id="dailyFold" class="panel"><summary>المهام المتكررة · ${repeats.length}</summary><ul class="plist">${repeats.map(agendaItem).join('')}</ul><small>سلسلة المهام الإلزامية · ${mustStreak()} أيام</small><button class="link" data-act="daily-new">إضافة مهمة يومية</button></details>
 <details id="habitFold" class="panel"><summary>العادات والأذكار</summary><small>سلسلة الصلوات الخمس · ${streak()} أيام</small>${habits.map((h) => `<button class="checkrow" data-act="habit-tick" data-id="${esc(h.id)}" data-k="${k}">${ic(h.done[k] ? 'check' : 'habit')} ${esc(h.name)}</button>`).join('')}${[
   ['am', 'أذكار الصباح'],
   ['pm', 'أذكار المساء'],
   ['wird', 'ورد القرآن'],
 ]
   .map(
     ([key, l]) =>
       `<button class="checkrow" data-act="log" data-k="${key}">${ic(log[key] ? 'check' : 'book')} ${l}</button>`,
   )
   .join('')}${navLink('habits', 'كل العادات')}</details>
 ${section('إنجاز اليوم', `<p>${done.length} من ${count} مهام · ${pomoToday()} جلسات تركيز</p>${bar(count ? (done.length / count) * 100 : 0)}${navLink('journal', 'مراجعة اليوم')}`)}</aside>
 ${section('جدول اليوم', timeline(k, true, new Set(ranked.map((x) => x.id))), `<button class="link" data-act="todayPlan">تعديل الجدول ${ic('left', 15)}</button>`)}</div>`;
}
// Task lists share the same actions and editor as the timeline.
function taskCard(t) {
  const id = `data-id="${esc(t.id)}"`,
    run = S.timer?.taskId === t.id;
  return `<article class="card compact" ${id} draggable="true"><div class="taskline">${tickTask(t)}<button class="taskOpen" data-act="task-edit" ${id}>${bidi(t.title)}</button>${priorityTag(t)}</div>
 <small>${bidi(projectName(t) || catName(t.cat))} · ${esc(STAT[t.status])}</small>
 <div class="taskmeta"><small class="${isOverdue(t) ? 'over' : ''}">${isOverdue(t) ? lateAr(daysLate(t)) : bidi(t.due || 'بلا موعد')} ${esc(t.beginTime)}</small><small>${fmtMin(t.est || 0)}</small><span class="grow"></span>
 ${active(t) ? smallButton('task-timer', run ? 'pause' : 'play', run ? 'إيقاف مؤقت' : 'تشغيل', id) + smallButton('focus', 'focus', 'وضع التركيز', id) : ''}
 ${isLater(t) || t.status === 'backlog' ? `<button class="link" data-act="task-today" ${id}>لليوم</button>` : ''}</div></article>`;
}
const boardScopes = [
  ['current', 'الحالية'],
  ['late', 'المتأخرة'],
  ['future', 'المقبلة'],
  ['held', 'غير النشطة'],
  ['history', 'السجل'],
  ['all', 'الكل'],
];
function inScope(t) {
  if (UI.q || UI.scope === 'all') return true;
  if (UI.scope === 'late') return isOverdue(t);
  if (UI.scope === 'history')
    return ['done', 'archived', 'cancelled', 'missed', 'skipped'].includes(t.status);
  if (UI.scope === 'held') return ['paused', 'deferred', 'waiting'].includes(t.status);
  if (UI.scope === 'current' && isOverdue(t) && t.status !== 'doing') return false;
  if (UI.scope === 'future') return futureDue(t) && ['todo', 'backlog', 'doing'].includes(t.status);
  return isDoneToday(t) || t.status === 'doing' || (!futureDue(t) && ['todo', 'backlog'].includes(t.status));
}
function colsHTML() {
  const tasks = S.tasks.filter(
    (t) => boardMatch(t) && inScope(t) && (!UI.priority || UI.priority === t.prio),
  );
  tasks.sort(
    UI.sort === 'new'
      ? (a, b) => b.created - a.created
      : UI.sort === 'date'
        ? (a, b) => (a.due || 'z').localeCompare(b.due || 'z')
        : compareTasks,
  );
  const groups = new Map();
  for (const t of tasks) {
    const key =
      UI.group === 'project'
        ? projectName(t) || 'بدون مشروع'
        : UI.group === 'date'
          ? t.due || 'بدون موعد'
          : UI.group === 'priority'
            ? PRIOS[t.prio]
            : '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  if (!tasks.length && UI.layout === 'list') return activeFiltersHTML() + blank('لا توجد مهام في هذا العرض');
  if (!tasks.length) groups.set('', []);
  return (
    activeFiltersHTML() +
    [...groups]
      .map(
        ([key, list]) =>
          (key ? `<h3 class="groupTitle">${bidi(key)}</h3>` : '') +
          (UI.layout === 'list'
            ? `<div class="listView">${list.map(taskCard).join('')}</div>`
            : `<div class="board">${['backlog', 'todo', 'doing', 'done']
                .map((st) => {
                  const rows = list.filter((x) => colOf(x) === st);
                  return `<section class="col" data-status="${st}"><div class="sec-h"><h3>${st === 'backlog' ? 'الوارد ولاحقًا' : STAT[st]} <small>${rows.length}</small></h3>${st !== 'done' ? smallButton('task-new', 'plus', 'إضافة مهمة', `data-status="${st}"`) : ''}</div>${rows.map(taskCard).join('') || blank('لا مهام')}</section>`;
                })
                .join('')}</div>`),
      )
      .join('')
  );
}
function viewBoard() {
  const select = (key, label, opts) =>
    selectField('board-' + key, label, opts, UI[key], 'data-change="boardFilter"');
  return `<div class="pagehead"><h2>المهام</h2>${addButton()}</div>
 <form class="quick" data-form="quick"><input id="quickTitle" type="text" dir="auto" aria-label="إضافة سريعة" placeholder="اكتب مهمة جديدة في الوارد…" maxlength="140" required><button class="btn">${ic('plus')} إضافة</button></form>
 <div class="boardTools"><input id="searchQ" dir="auto" type="text" aria-label="بحث في كل المهام" placeholder="بحث في المهام والمشاريع…" value="${esc(UI.q)}">${tabs(
   'layout',
   [
     ['board', 'لوحة'],
     ['list', 'قائمة'],
   ],
 )}
 <button class="btn" id="fbtn" data-act="f-panel" aria-expanded="${UI.fpanel}" aria-controls="fpanel">${fbtnHTML()} وفرز</button></div>
 <div class="filterGrid" id="fpanel" ${UI.fpanel ? '' : 'hidden'}>${select('proj', 'المشروع', [['all', 'الكل'], ['none', 'بدون مشروع'], ...S.projects.map((p) => [p.id, projectLabel(p)])])}${select('cat', 'التصنيف', [['all', 'الكل'], ...catKeys().map((k) => [k, catName(k)])])}${select('period', 'الفترة', [['all', 'الكل'], ['inbox', 'بلا فترة'], ...PERIODS.map((p) => [p.k, p.name])])}${select('priority', 'الأولوية', [['', 'الكل'], ...Object.entries(PRIOS)])}${select(
   'sort',
   'الفرز',
   [
     ['priority', 'الأولوية'],
     ['date', 'الموعد'],
     ['new', 'الأحدث'],
   ],
 )}${select('group', 'التجميع', [
   ['none', 'بدون'],
   ['project', 'المشروع'],
   ['date', 'التاريخ'],
   ['priority', 'الأولوية'],
 ])}<button class="link" data-act="f-clear">إعادة ضبط</button></div>
 ${tabs(
   'scope',
   boardScopes.map(([key, label]) => [
     key,
     key === 'late' ? label + ' (' + overdueList().length + ')' : label,
   ]),
 )}${UI.scope === 'late' ? reviewHTML() : ''}<div id="cols">${colsHTML()}</div>`;
}
CH.boardFilter = (el) => {
  UI[el.id.slice(6)] = el.value;
  render();
};
ACT['f-clear'] = () => {
  Object.assign(UI, {
    period: 'all',
    cat: 'all',
    proj: 'all',
    priority: '',
    sort: 'priority',
    group: 'none',
    q: '',
  });
  render();
};
ACT.late = () => {
  UI.scope = 'late';
  UI.view = 'board';
  ACT['f-clear']();
};
ACT['proj-board'] = (b) => {
  UI.scope = 'all';
  UI.view = 'board';
  UI.q = '';
  UI.proj = b.dataset.id;
  UI.period = UI.cat = 'all';
  UI.priority = '';
  render();
};
const stages = { active: 'نشط', deferred: 'مؤجل', completed: 'مكتمل', archived: 'مؤرشف' };
const areaOf = (p) =>
  (p &&
    pathOf(p.id)
      .reverse()
      .find((x) => x.area)?.area) ||
  'بدون مجال';
const stageOf = (p) => (p.archived ? 'archived' : p.stage || 'active');
function projectFields(p) {
  const areas = new Set([
    'الجامعة',
    'المسيرة المهنية',
    'اللغة الإنجليزية',
    'التطوير التقني',
    'الحياة الشخصية',
    ...S.projects.map((x) => x.area).filter(Boolean),
  ]);
  $('#projectFields').innerHTML =
    `<div class="g2">${field('area', 'المجال', 'text', p?.area, 'list="areas" maxlength="70" placeholder="يرث مجال المشروع الأب"')}<datalist id="areas">${[...areas].map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>${selectField('stage', 'الحالة', Object.entries(stages).slice(0, 3), p?.stage)}${selectField('projectPriority', 'الأولوية', Object.entries(PRIOS), p?.prio || 'normal')}${field('projectDeadline', 'الموعد النهائي', 'date', p?.deadline)}</div>`;
}
const projectValues = () => ({
  area: $('#area').value.trim(),
  stage: $('#stage').value,
  prio: $('#projectPriority').value,
  deadline: $('#projectDeadline').value,
});
function projectTasks(p) {
  return S.tasks.filter((t) => !t.daily && !t.ex && inside(t.projectId, p.id)).sort(compareTasks);
}
function projectCard(p, details = false) {
  const tasks = projectTasks(p).filter(
      (t) => !['cancelled', 'skipped', 'archived', 'missed'].includes(t.status),
    ),
    done = tasks.filter((x) => x.status === 'done').length;
  const spent = projMinutes(p.id),
    pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const milestone = tasks.find((x) => x.milestone && active(x)),
    next = tasks.find(active);
  const id = `data-id="${esc(p.id)}"`;
  return `<article class="panel projectCard"><header>${ic('folder', 21)} ${stages[stageOf(p)]} ${priorityTag(p)}<span class="grow"></span>${smallButton('proj-edit', 'edit', 'تعديل المشروع', id)}</header>
 <h3>${details ? bidi(projectLabel(p)) : `<button class="link" data-act="detail" ${id}>${bidi(projectLabel(p))} ${ic('left', 15)}</button>`}</h3>
 <div class="sec-h"><small>${done} / ${tasks.length} مهام</small><strong class="num">${pct}%</strong></div>${bar(pct)}
 <p>المسجّل ${fmtMin(spent)} · المتبقي ${fmtMin(p.goalMin ? Math.max(0, p.goalMin - spent) : tasks.filter(active).reduce((n, t) => n + remaining(t), 0))}</p>
 <small>الموعد · ${bidi(p.deadline || 'غير محدد')}</small>
 <small>المعلم · ${bidi(milestone?.title || 'غير محدد')}</small>
 <footer>${next ? `<button class="link" data-act="task-edit" data-id="${esc(next.id)}">التالي · ${bidi(next.title)}</button>` : `<span>${tasks.length && done === tasks.length ? 'اكتملت المهام' : 'لا مهمة تالية'}</span>`} ${smallButton('proj-task', 'plus', 'مهمة جديدة', id)}</footer></article>`;
}
ACT.detail = (b) => {
  UI.project = b.dataset.id;
  UI.projectTab = 'overview';
  render();
  window.scrollTo(0, 0);
};
function viewProjects() {
  const p = projById(UI.project);
  if (p) {
    const tasks = projectTasks(p),
      rows = tasks.filter((x) => UI.projectTab !== 'milestones' || x.milestone);
    const activity = records()
      .filter((r) => inside(sessPid(r), p.id))
      .reverse();
    return `<header class="pagehead">${navLink('projects', 'المشاريع')}<button class="btn" data-act="proj-board" data-id="${esc(p.id)}">فتح اللوحة</button></header><h2>${bidi(p.name)}</h2>${tabs(
      'projectTab',
      [
        ['overview', 'نظرة عامة'],
        ['milestones', 'المعالم'],
        ['tasks', 'المهام'],
        ['activity', 'النشاط'],
      ],
    )}
 <div class="detail">${UI.projectTab === 'overview' ? projectCard(p, true) : UI.projectTab === 'activity' ? activity.map((r) => `<div class="panel">${bidi(taskById(r.id)?.title || 'جلسة')} · ${GF.format(new Civil(r.s))} · ${fmtMin((r.e - r.s) / 60000)}</div>`).join('') || blank('لا نشاط مسجّل') : rows.map(taskCard).join('') || blank('لا توجد عناصر')}</div>`;
  }
  const list = S.projects
    .filter((x) => !UI.stage || stageOf(x) === UI.stage)
    .sort((a, b) => projectLabel(a).localeCompare(projectLabel(b), 'ar'));
  const areas = [...new Set(list.map(areaOf))];
  return `<header class="pagehead"><h2>المشاريع</h2><button class="btn primary" data-act="proj-new">${ic('plus')} مشروع جديد</button></header>${tabs('stage', [['', 'الكل'], ...Object.entries(stages)])}
 ${
   areas
     .map(
       (a) =>
         `<h3 class="groupTitle">${bidi(a)}</h3><div class="projgrid">${list
           .filter((x) => areaOf(x) === a)
           .map((x) => projectCard(x))
           .join('')}</div>`,
     )
     .join('') || blank('أنشئ مشروعًا واختر مجاله لربط مهامك به.')
 }<p class="muted">وقت بلا مشروع · ${fmtMin(projMinutes(''))}</p>`;
}
ACT.focus = (b) => {
  const id = S.pomo.running ? S.pomo.taskId : (b.dataset.id ?? S.timer?.taskId ?? ordered(todayKey())[0]?.id);
  if (S.timer && id !== S.timer.taskId) {
    if (!confirm('إيقاف المؤقت الحالي والانتقال إلى مهمة أخرى؟')) return;
    stopTimer();
  }
  UI.focusId = id || '';
  UI.previous = UI.view;
  UI.view = 'pomo';
  UI.focusType =
    S.pomo.running || (!S.timer && UI.focusType === 'pomo' && id === S.pomo.taskId) ? 'pomo' : 'normal';
  render();
  window.scrollTo(0, 0);
};
ACT.leaveFocus = () => {
  UI.view = UI.previous || 'dashboard';
  render();
};
ACT.focusTimer = () => {
  if (UI.focusId) toggleTaskTimer(UI.focusId);
  else if (S.timer?.taskId === '') ACT['timer-stop']();
  else ACT.general();
};
ACT.focusDone = () => {
  const id = UI.focusId;
  UI.view = UI.previous || 'dashboard';
  setStatus(id, 'done');
};
ACT.focusType = (b) => {
  if (UI.focusType === b.dataset.v) return;
  if (S.pomo.running) pomoPause();
  if (S.timer) stopTimer();
  UI.focusType = b.dataset.v;
  S.pomo.taskId = UI.focusId || '';
  save();
  render();
};
CH.focusPick = (el) => {
  UI.focusId = el.value;
  S.pomo.taskId = el.value;
  save();
  render();
};
CH.focusSub = (el) => {
  const t = taskById(UI.focusId);
  if (t) {
    t.subs[+el.dataset.i].d = el.checked;
    save();
  }
};
function viewPomo() {
  const t = taskById(UI.focusId),
    running = S.timer && S.timer.taskId === (t?.id || ''),
    pomo = UI.focusType === 'pomo';
  const options = [
    ['', 'تركيز عام'],
    ...S.tasks.filter((x) => active(x) && !x.daily).map((x) => [x.id, x.title]),
  ];
  const pick = selectField('focusPick', 'المهمة', options, UI.focusId, 'data-change="focusPick"');
  return `<section class="focusScreen"><button class="link" data-act="leaveFocus">${ic('x')} خروج من التركيز</button>
 <div class="switcher">${[
   ['normal', 'مؤقت'],
   ['pomo', 'بومودورو'],
 ]
   .map(
     ([key, l]) =>
       `<button data-act="focusType" data-v="${key}" aria-pressed="${UI.focusType === key}">${l}</button>`,
   )
   .join('')}</div>
 ${t ? `<h2>${bidi(t.title)}</h2><p>المتوقع ${fmtMin(t.est)} · المسجّل <b class="num" data-live="task" data-id="${esc(t.id)}"></b></p>` : ''}
 ${!running && !S.pomo.running ? pick : ''}
 ${pomo ? pomodoroControls() : `<strong class="focusTime num" data-live="session" data-id="${esc(t?.id)}"></strong><button class="btn primary" data-act="focusTimer">${ic(running ? 'pause' : 'play')} ${running ? 'إيقاف مؤقت' : 'بدء التركيز'}</button>`}
 ${(t?.subs || []).map((s, i) => `<label class="checkrow"><input type="checkbox" data-change="focusSub" data-i="${i}" ${s.d ? 'checked' : ''}>${bidi(s.t)}</label>`).join('')}
 ${t ? `<button class="btn" data-act="focusDone">${ic('check')} إنهاء المهمة</button>` : ''}</section>`;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && UI.view === 'pomo' && !document.querySelector('dialog[open]')) ACT.leaveFocus();
});
function reviewReport(r) {
  const areas = new Map(),
    settings = S.settings;
  let important = 0;
  const until = filters.to ? +parseKey(shift(filters.to, 1)) : Date.now();
  for (const row of records()) {
    const t = taskById(row.id);
    if (!matches(t)) continue;
    const min = Engine.minutes([row], r.from, until);
    if (!min) continue;
    const key = areaOf(projById(sessPid(row)));
    areas.set(key, (areas.get(key) || 0) + min);
    if (
      t &&
      PO[t.prio] <= PO[settings.priorityLevel || 'high'] &&
      (!settings.priorityProject || inside(t.projectId, settings.priorityProject))
    )
      important += min;
  }
  const assigned = S.tasks.filter(
    (t) =>
      !t.daily &&
      !t.ex &&
      matches(t) &&
      t.due &&
      parseKey(t.due) >= r.from &&
      parseKey(t.due) < until &&
      (active(t) || t.status === 'done' || t.status === 'missed'),
  );
  const estimate = assigned.reduce((n, t) => n + (t.est || 0), 0),
    done = assigned.filter((t) => t.status === 'done').length;
  const k = todayKey(),
    p = plan(k),
    week = weekChart();
  const suggestions = p.tasks
    .filter((t) => matches(t) && remaining(t) > 0)
    .sort(compareTasks)
    .slice(0, 6)
    .map((t) => {
      const slot =
        p.planned <= p.available && p.slots.find((x) => x.k !== t.period && x.free - x.load >= remaining(t));
      return `<div class="slot"><span>${bidi(t.title)}<small>${fmtMin(remaining(t))} · ${slot ? 'جرّب فترة ' + slot.name : 'راجع موعد الغد أو قسّم المهمة'}</small></span><button class="link" data-act="task-edit" data-id="${esc(t.id)}">إعادة الجدولة</button></div>`;
    })
    .join('');
  return `<div class="reportGrid">${section('الوقت حسب المجال', [...areas].map(([a, m]) => `<div class="sec-h"><span>${bidi(a)}</span><b>${fmtMin(m)}</b></div>${bar((m / r.focus) * 100)}`).join('') || blank('لا وقت مسجّل'))}
 ${section('حصيلة الفترة', `<p>تقديرات المهام المجدولة ${fmtMin(estimate)} · المسجّل ${fmtMin(r.focus)}</p><p>اكتمل ${done} من ${assigned.length} مهام مجدولة</p>${bar(assigned.length ? (100 * done) / assigned.length : 0)}<p>الوقت ضمن الأولويات الحالية · ${r.focus ? Math.round((100 * important) / r.focus) + '%' : '—'}</p>`)}
 ${section('آخر سبعة أيام', week.svg + '<small>إجمالي التركيز بالدقائق لكل المهام</small>')}
 ${section('مراجعة اليوم', suggestions || blank('لا مهام متبقية بتقدير زمني'), navLink('journal', 'المذكرة'))}</div>${reviewHTML()}`;
}
