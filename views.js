'use strict';
const field = (id, label, type = 'text', v = '', attrs = '') =>
  '<label class="field">' +
  label +
  '<input id="' +
  id +
  '" type="' +
  type +
  '" value="' +
  esc(v) +
  '" ' +
  attrs +
  '></label>';
const selectField = (id, label, opts, v = '', attrs = '') =>
  '<label class="field">' +
  label +
  '<select id="' +
  id +
  '" ' +
  attrs +
  '>' +
  opts
    .map(
      ([key, name]) =>
        '<option value="' + esc(key) + '" ' + (key === v ? 'selected' : '') + '>' + esc(name) + '</option>',
    )
    .join('') +
  '</select></label>';
const check = (id, label, v) =>
  '<label><input type="checkbox" id="' + id + '" ' + (v ? 'checked' : '') + '> ' + label + '</label>';
const weekdays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
let draft = null;
function taskOptions(t) {
  const root = seriesOf(t),
    rule = root && ruleOf(root);
  $('#tRepeat').value = rule?.repeat || t.repeat;
  $('#advanced').innerHTML =
    '<div class="g2">' +
    field('beginTime', 'بداية ثابتة', 'time', t.beginTime) +
    field('endTime', 'نهاية ثابتة', 'time', t.endTime) +
    field('deadline', 'الموعد النهائي', 'date', t.deadline) +
    selectField('goalId', 'الهدف', [['', 'بدون هدف'], ...S.goals.map((g) => [g.id, g.name])], t.goalId) +
    check('milestone', 'معلم للمشروع', t.milestone) +
    check('attended', 'حضرت الجلسة', t.attended) +
    '</div>' +
    (rule
      ? selectField('scope', 'نطاق التعديل', [
          ['one', 'هذا الموعد فقط'],
          ['all', 'السلسلة والنسخ المقبلة'],
        ])
      : '') +
    '<details><summary>خيارات التكرار والفترات</summary><div class="g2">' +
    field('every', 'كل كم يوم / أسبوع / شهر', 'number', rule?.every || 1, 'min="1" max="365"') +
    field('until', 'حتى', 'date', rule?.until) +
    check('pauseRule', 'إيقاف التكرار مؤقتًا', rule?.paused) +
    '</div>' +
    '<p class="muted">اختر الأيام للتكرار الأسبوعي. اترك الدقائق والفترة فارغة لاستخدام القيم الأساسية.</p>' +
    weekdays
      .map(
        (name, i) =>
          '<div class="weekday">' +
          check('wd' + i, name, rule?.days?.includes(i)) +
          field('minutes' + i, 'الدقائق', 'number', rule?.variants?.[i]?.est, 'min="0" max="1440"') +
          selectField(
            'period' + i,
            'الفترة',
            [['', 'الأساسية'], ...PERIODS.map((p) => [p.k, p.name])],
            rule?.variants?.[i]?.period,
          ) +
          '</div>',
      )
      .join('') +
    '</details>';
}
function commitTask(data, status, daily) {
  const old = taskById(EDIT) || draft,
    root = old && seriesOf(old),
    prior = root && ruleOf(root);
  const all = !prior || $('#scope')?.value === 'all';
  const value = (id) => $('#' + id).value;
  for (const key of ['beginTime', 'endTime', 'goalId', 'deadline']) data[key] = value(key);
  for (const key of ['milestone', 'attended']) data[key] = $('#' + key).checked;
  if ((data.beginTime || data.endTime) && (!data.beginTime || data.endTime <= data.beginTime))
    return alert('أدخل بداية ونهاية صحيحتين في اليوم نفسه');
  if (data.beginTime && !data.est) data.est = clockMin(data.endTime) - clockMin(data.beginTime);
  if (daily) data.repeat = 'daily';
  if (!all) {
    const changed =
      data.repeat !== prior.repeat ||
      $('#pauseRule').checked !== !!prior.paused ||
      value('until') !== (prior.until || '') ||
      +value('every') !== (prior.every || 1) ||
      weekdays.some(
        (_, i) =>
          $('#wd' + i).checked !== !!prior.days?.includes(i) ||
          value('minutes' + i) !== String(prior.variants?.[i]?.est ?? '') ||
          value('period' + i) !== (prior.variants?.[i]?.period || ''),
      );
    if (changed) return alert('اختر نطاق السلسلة لتعديل قاعدة التكرار أو إيقافها');
    data.repeat = old.repeat;
  }
  if (!data.due && (daily || data.beginTime || data.repeat !== 'none')) data.due = todayKey();
  const id = old?.id || uid(),
    origin = old?.origin || old?.due || data.due;
  let rule;
  if (all && data.repeat !== 'none') {
    const days = [],
      variants = {};
    weekdays.forEach((name, i) => {
      if ($('#wd' + i).checked) days.push(i);
      const est = value('minutes' + i),
        period = value('period' + i);
      variants[i] = { ...(est !== '' ? { est: +est } : {}), ...(period ? { period } : {}) };
    });
    const start = prior?.start || data.due,
      until = value('until');
    if (until && until < start) return alert('نهاية التكرار تسبق البداية');
    const paused = $('#pauseRule').checked;
    rule = {
      start,
      until,
      repeat: data.repeat,
      every: +value('every') || 1,
      days,
      variants,
      paused,
      resume: prior?.paused && !paused ? todayKey() : prior?.resume,
      base: { ...data },
    };
    if (!prior && !daily && !paused) {
      if (!Engine.occurs(rule, start)) return alert('اختر تاريخ بداية يوافق أحد الأيام المحددة');
      Object.assign(data, Engine.variant(rule, start));
    }
  }
  if (rule && Engine.occurs(rule, data.due)) Object.assign(data, Engine.variant(rule, data.due));
  const candidate = { ...old, ...data, id, status };
  if (!approve([candidate], data.due || (data.period && todayKey()))) return;
  if (rule && !rule.paused) {
    for (let i = 1; i <= 31; i++) {
      const k = shift(data.due, i);
      if (!Engine.occurs(rule, k)) continue;
      const x = {
        ...Engine.variant(rule, k),
        id: (root?.rid || root?.id || id) + (daily || root?.daily ? '@' : '~') + k,
        due: k,
        status: 'todo',
      };
      const existing = taskById(x.id);
      if (existing && (existing.exception || existing.status !== 'todo' || taskSpent(existing))) continue;
      const q = plan(k, [x]);
      if (q.warnings.length) {
        if (!approve([x], k)) return;
        break;
      }
    }
  }
  if (prior && !all && !root.rule) root.rule = { ...prior, base: structuredClone(prior.base) };
  if (draft) materialize(draft);
  let t = old;
  if (t) {
    const { due, ...fields } = data;
    Object.assign(t, fields, { ex: false });
    setDue(t, due);
  } else t = newTask({ ...data, id });
  if (daily) Object.assign(t, { daily: true, since: candidate.due, due: '', status: 'todo' });
  if (all && (rule || prior)) {
    const owner = root || t;
    owner.rule = rule || { ...prior, paused: true, repeat: 'none', base: { ...data } };
    owner.origin = owner.origin || origin;
    owner.repeat = owner.rule.repeat;
    owner.nextDue = '';
    for (const x of S.tasks) {
      if (
        x === t ||
        x.seriesId !== owner.id ||
        x.due < todayKey() ||
        x.status !== 'todo' ||
        x.exception ||
        taskSpent(x)
      )
        continue;
      const fresh = preview(owner, x.origin);
      if (fresh) Object.assign(x, fresh);
      else if (!owner.rule.paused) x.status = 'skipped';
    }
  } else if (prior) t.exception = true;
  if (!daily && status !== t.status) setStatus(t.id, status, true);
  if (!daily) laterToast(t);
  draft = null;
  ensureDaily();
  save();
  $('#dlg').close();
  render();
}
function agendaItem(t) {
  const time = t.beginTime
    ? t.beginTime + ' – ' + t.endTime
    : PERIODS.find((p) => p.k === t.period)?.name || '';
  return (
    '<li><button class="link" data-act="occurrence" data-k="' +
    esc(t.due) +
    '" data-id="' +
    esc(t.id) +
    '">' +
    esc(t.title) +
    '</button> · ' +
    esc(time) +
    ' · ' +
    fmtMin(t.est || 0) +
    ' · ' +
    (t.virtual ? 'متوقعة' : STAT[t.status]) +
    '</li>'
  );
}
ACT.occurrence = (b) => {
  const x = schedule(b.dataset.k).find((t) => t.id === b.dataset.id);
  if (x) openTask(x.id, { draft: x.virtual ? x : null });
};
ACT.week = () => {
  UI.week = !UI.week;
  render();
};
function weekView(k) {
  const [a] = windowFor(k, 'week');
  return (
    '<section class="panel">' +
    weekdays
      .map((_, i) => {
        const date = shift(a, i);
        return (
          '<h4>' +
          esc(GF.format(parseKey(date))) +
          '</h4><ul>' +
          schedule(date).map(agendaItem).join('') +
          '</ul>'
        );
      })
      .join('') +
    '</section>'
  );
}
const prompts = {
  wake: 'وقت الاستيقاظ',
  arrival: 'الوصول لمكان العمل',
  sleep: 'وقت النوم',
  energy: 'مستوى الطاقة',
  hours: 'الساعات المنتجة',
  university: 'العمل الجامعي',
  technical: 'العمل التقني',
  english: 'الإنجليزية',
  code: 'CodeMap',
  blocks: 'التحديات والعوائق',
  learn: 'الدروس المستفادة',
  thanks: 'الامتنان',
  next: 'أهم ثلاث أولويات للغد',
};
function review(k, j) {
  const cycle = UI.reviewCycle || '',
    [a, b] = windowFor(k, cycle);
  const tasks = S.tasks.filter(
    (t) => !t.ex && !t.daily && t.status === 'done' && t.doneAt >= parseKey(a) && t.doneAt < parseKey(b),
  );
  const summary =
    fmtMin(Engine.minutes(records(), +parseKey(a), +parseKey(b))) +
    ' · ' +
    (tasks.map((t) => t.title).join('، ') || 'لا مهام منجزة');
  return (
    selectField(
      'reviewCycle',
      'فترة المراجعة',
      [
        ['', 'اليوم'],
        ['week', 'الأسبوع'],
        ['month', 'الشهر'],
      ],
      cycle,
      'data-change="reviewCycle"',
    ) +
    '<p>' +
    esc(a) +
    ' – ' +
    shift(b, -1) +
    ' · ' +
    esc(summary) +
    '</p>' +
    '<label class="field">ملخص قابل للتعديل<textarea data-entry="summary' +
    cycle +
    '" placeholder="' +
    esc(summary) +
    '">' +
    esc(j.fields?.['summary' + cycle] ?? summary) +
    '</textarea></label>' +
    (cycle
      ? ''
      : '<div class="g2">' +
        Object.entries(prompts)
          .filter(([id]) => !S.settings.hiddenFields?.includes(id))
          .map(([id, label]) =>
            field(
              'entry' + id,
              label,
              ['wake', 'arrival', 'sleep'].includes(id) ? 'time' : 'text',
              j.fields?.[id],
              'data-entry="' + id + '"',
            ),
          )
          .join('') +
        '</div>')
  );
}
CH.reviewCycle = (el) => {
  UI.reviewCycle = el.value;
  render();
};
document.addEventListener('input', (e) => {
  const id = e.target.dataset.entry;
  if (!id) return;
  const j = (S.journal[UI.jday || todayKey()] ??= { text: '', mood: 0 });
  (j.fields ??= {})[id] = e.target.value;
  save();
});
function preferences() {
  const s = S.settings;
  const setting = (key, label, type = 'text', fallback = '') =>
    field(key, label, type, s[key] ?? fallback, 'data-change="pref"');
  return (
    '<section class="panel planning"><h3>التخطيط والمراجعة</h3><div class="g2">' +
    setting('zone', 'المنطقة الزمنية للموقع (مثل Africa/Cairo)؛ الفراغ لتوقيت الجهاز') +
    setting('limitMin', 'سقف الإنتاج اليومي بالدقائق', 'number', 480) +
    setting('restMin', 'استراحة لكل فترة بالدقائق', 'number', 10) +
    setting('workStart', 'بداية العمل', 'time', '00:00') +
    setting('workEnd', 'نهاية العمل (فارغة لمنتصف الليل)', 'time') +
    setting('objective', 'الهدف الاستراتيجي') +
    setting('priorityFrom', 'من', 'date') +
    setting('priorityTo', 'حتى', 'date') +
    selectField(
      'priorityProject',
      'المشروع النشط وفروعه',
      [['', 'كل المشاريع'], ...S.projects.map((p) => [p.id, projectLabel(p)])],
      s.priorityProject,
      'data-change="pref"',
    ) +
    selectField(
      'priorityLevel',
      'الأولويات النشطة',
      [
        ['urgent', 'P0'],
        ['high', 'P0 – P1'],
        ['normal', 'P0 – P2'],
        ['optional', 'الجميع'],
      ],
      s.priorityLevel || 'high',
      'data-change="pref"',
    ) +
    '</div>' +
    check('review', 'تفعيل المراجعة اليومية', s.review).replace(
      'type="checkbox"',
      'type="checkbox" data-change="pref"',
    ) +
    '<details><summary>حقول المراجعة</summary><div class="g2">' +
    Object.entries(prompts)
      .map(([id, label]) =>
        check(id, label, !s.hiddenFields?.includes(id)).replace(
          'type="checkbox"',
          'type="checkbox" data-change="prompt"',
        ),
      )
      .join('') +
    '</div></details></section>'
  );
}
CH.prompt = (el) => {
  const hidden = new Set(S.settings.hiddenFields);
  if (el.checked) hidden.delete(el.id);
  else hidden.add(el.id);
  S.settings.hiddenFields = [...hidden];
  save();
};
CH.pref = (el) => {
  const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value.trim();
  const s = { ...S.settings, [el.id]: v };
  if (
    (el.type === 'number' && (v < 0 || v > 1440)) ||
    (s.workEnd && s.workStart >= s.workEnd) ||
    (s.priorityTo && s.priorityFrom > s.priorityTo)
  ) {
    alert('راجع المدة وترتيب البداية والنهاية');
    render();
    return;
  }
  try {
    Engine.zone(s.zone);
  } catch {
    alert('المنطقة الزمنية غير صالحة');
    render();
    return;
  }
  S.settings = s;
  save();
  if (el.id === 'zone') {
    ensureDaily();
    reloadTimes();
  }
  if (el.id === 'review') ensureDaily();
};
const filters = {};
function matches(t) {
  if (!t) return !['projectId', 'cat', 'prio', 'goalId', 'status'].some((k) => filters[k]);
  return (
    (!filters.projectId || inside(t.projectId, filters.projectId)) &&
    (!filters.goalId ||
      t.goalId === filters.goalId ||
      S.goals.some((g) => g.id === filters.goalId && !goalManual(g) && goalMatch(g, t))) &&
    ['cat', 'prio', 'status'].every((k) => !filters[k] || t[k] === filters[k])
  );
}
function reportFilters() {
  const attr = 'data-change="reportFilter"';
  const select = (key, label, options) =>
    selectField('filter-' + key, label, [['', 'الكل'], ...options], filters[key], attr);
  return (
    '<details class="panel" ' +
    (Object.values(filters).some(Boolean) ? 'open' : '') +
    '><summary>تصفية الوقت والمهام</summary><div class="g2">' +
    field('from', 'من', 'date', filters.from, attr) +
    field('to', 'حتى', 'date', filters.to, attr) +
    select(
      'projectId',
      'المشروع وفروعه',
      S.projects.map((p) => [p.id, projectLabel(p)]),
    ) +
    select(
      'goalId',
      'الهدف',
      S.goals.map((g) => [g.id, g.name]),
    ) +
    select(
      'cat',
      'التصنيف',
      catKeys().map((k) => [k, catName(k)]),
    ) +
    select('prio', 'الأولوية', Object.entries(PRIOS)) +
    select('status', 'الحالة', Object.entries(STAT)) +
    '</div></details>'
  );
}
CH.reportFilter = (el) => {
  const key = el.id.replace('filter-', '');
  filters[key] = el.value;
  if (filters.to && filters.from > filters.to) {
    filters[key] = '';
    alert('راجع نطاق التواريخ');
  }
  render();
};
function insights() {
  const k = todayKey(),
    p = plan(k),
    s = S.settings;
  const inRange = (!s.priorityFrom || s.priorityFrom <= k) && (!s.priorityTo || k <= s.priorityTo);
  const priority = (t) =>
    t &&
    PO[t.prio] <= PO[s.priorityLevel || 'high'] &&
    (!s.priorityProject || inside(t.projectId, s.priorityProject));
  const outside = Engine.minutes(
    records().filter((r) => !priority(taskById(r.id))),
    +parseKey(k),
    +parseKey(shift(k, 1)),
  );
  const goals = S.goals.filter((g) => g.cycle === 'week' && !g.paused && !g.archived);
  const week = windowFor(k, 'week')[0];
  const done = S.tasks.filter((t) => !t.ex && !t.daily && t.status === 'done' && t.doneAt >= parseKey(week));
  const due = S.tasks
    .filter((t) => !t.ex && !t.daily && active(t) && t.prio === 'urgent' && (t.deadline || t.due))
    .sort((a, b) => (a.deadline || a.due).localeCompare(b.deadline || b.due));
  const recurring = S.tasks.filter(
    (t) =>
      !t.ex &&
      !t.daily &&
      (t.seriesId || t.tplId || t.rule) &&
      t.due >= week &&
      t.due <= k &&
      t.status !== 'skipped',
  );
  const next = Array.from({ length: 7 }, (_, i) => plan(shift(k, i + 1)));
  const planned =
    p.tasks.reduce((n, t) => n + (t.est || 0), 0) +
    schedule(k)
      .filter((t) => t.status === 'done')
      .reduce((n, t) => n + (t.est || 0), 0);
  const previous = Engine.minutes(records(), +parseKey(shift(week, -7)), +parseKey(week));
  const current = Engine.minutes(records(), +parseKey(week), Date.now());
  const distribution = new Map();
  for (const row of records()) {
    const n = Engine.minutes([row], +parseKey(week), Date.now());
    if (!n) continue;
    const id = sessPid(row);
    distribution.set(id, (distribution.get(id) || 0) + n);
  }
  const projects = [...distribution]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => esc(projById(id) ? projectLabel(projById(id)) : 'بدون مشروع') + ' ' + fmtMin(n))
    .join(' · ');
  return (
    '<section class="panel planning"><h3>مراجعة الخطة</h3><p>تقديرات اليوم ' +
    fmtMin(planned) +
    ' · المسجل ' +
    fmtMin(p.actual) +
    ' · المواعيد الثابتة ' +
    fmtMin(p.booked) +
    ' · المخطط المتبقي ' +
    fmtMin(p.planned) +
    ' من ' +
    fmtMin(p.available) +
    ' (' +
    (p.available ? Math.round((p.planned / p.available) * 100) + '%' : '—') +
    ')</p>' +
    '<p class="over">' +
    esc(p.warnings.join('، ')) +
    '</p>' +
    (inRange
      ? '<p>' +
        esc(s.objective || 'الأولويات النشطة') +
        ' · الوقت خارج الأولويات اليوم ' +
        fmtMin(outside) +
        '</p>'
      : '') +
    (inRange &&
    due.length &&
    p.tasks.filter((t) => !priority(t)).reduce((n, t) => n + remaining(t), 0) > p.available / 2
      ? '<strong class="over">أكثر من نصف السعة خارج الأولويات مع التزامات حرجة مفتوحة.</strong>'
      : '') +
    '<p>هذا الأسبوع ' +
    fmtMin(current) +
    ' · الأسبوع السابق ' +
    fmtMin(previous) +
    '</p><p>' +
    projects +
    '</p>' +
    '<p>الأسبوع · الأهداف المحققة ' +
    goals.filter((g) => goalVal(g) >= g.target).length +
    '/' +
    goals.length +
    ' · المعالم المنجزة ' +
    done.filter((t) => t.milestone).length +
    ' · التكرار ' +
    recurring.filter((t) => t.status === 'done').length +
    '/' +
    recurring.length +
    '</p>' +
    '<p>الأيام السبعة المقبلة · الالتزامات ' +
    fmtMin(next.reduce((n, d) => n + d.planned, 0)) +
    ' · أيام التعارض ' +
    next.filter((d) => d.warnings.length).length +
    '</p>' +
    (due.length
      ? '<h4>أقرب الالتزامات الحرجة</h4>' +
        due
          .slice(0, 4)
          .map(
            (t) =>
              '<button class="link" data-act="task-edit" data-id="' +
              esc(t.id) +
              '">' +
              esc(t.title) +
              ' · ' +
              esc(t.deadline || t.due) +
              '</button>',
          )
          .join('')
      : '') +
    '</section>'
  );
}
function extras() {
  if (UI.view === 'settings') return showConflict() + preferences();
  if (UI.view === 'dashboard') return insights();
  return '';
}

// Fetch only the month being viewed. Ignore responses after a location change.
async function calendarMonth(k) {
  if (DAYS[k]) return;
  const [year, month] = k.split('-').map(Number),
    target = DAYS;
  try {
    const rows = await fetchMonth(year, month);
    if (DAYS !== target) return;
    for (const day of Object.keys(rows)) DAYS[year + '-' + pad(month) + '-' + pad(day)] = rows[day];
    if (UI.view === 'calendar' && !document.querySelector('dialog[open]')) render();
  } catch {
    toast('تعذّر تحميل مواقيت الشهر. السعة تقديرية.');
  }
}
function forecast() {
  const start = filters.from || todayKey(),
    end = filters.to || shift(start, 6);
  const last = shift(start, 365),
    through = end > last ? last : end;
  let fixed = 0,
    flex = 0,
    commitments = 0;
  for (let k = start; k <= through; k = shift(k, 1)) {
    for (const t of schedule(k).filter((t) => matches(t) && active(t))) {
      const n = t.beginTime ? clockMin(t.endTime) - clockMin(t.beginTime) : remaining(t);
      if (t.beginTime) fixed += n;
      else flex += n;
      if (k > todayKey()) commitments += n;
    }
  }
  return (
    '<p class="muted">الالتزامات المفتوحة ' +
    esc(start) +
    ' – ' +
    esc(through) +
    ' · مواعيد ثابتة ' +
    fmtMin(fixed) +
    ' · عمل مرن ' +
    fmtMin(flex) +
    ' · منها بعد اليوم ' +
    fmtMin(commitments) +
    (through < end ? ' · أول ٣٦٦ يومًا فقط' : '') +
    '</p>'
  );
}
