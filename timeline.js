'use strict';
// Daily and weekly views share the same schedule and capacity calculation as Today.
function warningLine(p) {
  return p.warnings.length
    ? `<div class="notice conflict">${ic('alert')} ${esc(p.warnings.join(' · '))} ${UI.view === 'dashboard' ? '<button class="link" data-act="todayPlan">مراجعة</button>' : ''}</div>`
    : '';
}
const clockText = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const wallMinutes = (d) => d.getHours() * 60 + d.getMinutes();
function timeline(k, compact = false, rankedIds = new Set()) {
  const today = k === todayKey(),
    periods = periodsOn(parseKey(k)) || [],
    events = [],
    fixed = [],
    unplaced = [];
  const tasks = schedule(k).filter(
    (x) => !['archived', 'cancelled', 'backlog', 'deferred'].includes(x.status),
  );
  if (today) tasks.push(...S.tasks.filter((t) => !t.due && isToday(t) && !t.ex));
  for (const p of periods) {
    const start = wallMinutes(p.start),
      end = Math.min(1440, start + (p.from === 'sunrise' ? 0 : S.settings.prayerMin));
    const toggle =
      today && p.from !== 'sunrise'
        ? `<button class="tick ${S.log[k]?.[p.from] ? 'on' : ''}" data-act="log" data-k="${p.from}" aria-label="تسجيل صلاة ${PRN[p.from]}">${ic('check', 14)}</button>`
        : '';
    events.push({
      start,
      end,
      kind: 'prayer',
      html: `${ic(p.k === 'isha' || p.k === 'fajr' ? 'moon' : 'sun', 17)} ${PRN[p.from]} ${toggle}`,
    });
  }
  for (const x of breaksOn(k))
    events.push({
      start: clockMin(x.start),
      end: clockMin(x.end),
      kind: 'rest',
      html: `${ic('cup')} استراحة ${smallButton('breakEdit', 'edit', 'تعديل الاستراحة', `data-k="${k}" data-id="${esc(x.id)}"`)}`,
    });
  for (const t of tasks) {
    const period = periods.find((p) => p.k === t.period),
      timed = !!t.beginTime;
    if (compact && !timed && !period && !t.must && active(t) && rankedIds.has(t.id)) continue;
    const html = `<button class="blockTitle" data-act="${t.due ? 'occurrence' : 'task-edit'}" data-k="${k}" data-id="${esc(t.id)}">${bidi(t.title)}<small>${[isOverdue(t) && lateAr(daysLate(t)), !timed && PERIODS.find((p) => p.k === t.period)?.name, projectName(t), t.est && fmtMin(t.est), t.virtual ? 'متوقعة' : !active(t) && STAT[t.status]].filter(Boolean).map(bidi).join(' · ')}</small></button>${t.virtual ? '' : active(t) || t.status === 'done' ? tickTask(t) : ''}`;
    if (!timed && !period) {
      unplaced.push(`<div class="unslotted" draggable="true" data-block="${esc(t.id)}">${html}</div>`);
      continue;
    }
    const start = timed
      ? clockMin(t.beginTime)
      : wallMinutes(period.start) + (period.from === 'sunrise' ? 0 : S.settings.prayerMin);
    const ev = {
      start,
      end: timed && active(t) ? clockMin(t.endTime) : start,
      timeEnd: t.endTime,
      kind: active(t) ? 'work' : 'finished',
      html,
      id: t.id,
      flex: !timed,
    };
    events.push(ev);
    if (timed && active(t)) fixed.push(ev);
  }
  for (const ev of fixed)
    if (events.some((x) => x !== ev && x.end > x.start && x.end > ev.start && ev.end > x.start))
      ev.kind = 'clash';
  const start = Math.max(
    today ? wallMinutes(new Civil()) : 0,
    clockMin(S.settings.workStart || '00:00'),
    periods.length ? wallMinutes(periods[0].start) : 0,
  );
  const end = clockMin(S.settings.workEnd || '23:59');
  if (!compact) {
    let cursor = start;
    const gap = (finish) => {
      if (finish - cursor < 5) return;
      const from = clockText(cursor),
        to = clockText(Math.min(cursor + 30, finish));
      events.push({
        start: cursor,
        end: finish,
        kind: 'gap',
        html: `<button class="link" data-act="blockNew" data-k="${k}" data-begin="${from}" data-end="${to}">${ic('plus', 15)} متاح للحجز · ${fmtMin(finish - cursor)}</button>`,
      });
    };
    for (const x of events.filter((x) => x.end > x.start).sort((a, b) => a.start - b.start)) {
      gap(Math.min(end, x.start));
      cursor = Math.max(cursor, x.end);
    }
    gap(end);
  }
  const rows = events
    .sort((a, b) => a.start - b.start)
    .map(
      (x) =>
        `<div class="timeRow ${x.kind}" ${x.id ? `draggable="true" data-block="${esc(x.id)}"` : ''}><time>${x.flex ? 'مرن' : clockText(x.start)}${x.timeEnd || x.end > x.start ? `<small>${esc(x.timeEnd || clockText(x.end))}</small>` : ''}</time><i></i><div>${x.kind === 'clash' ? '<strong class="over">تداخل</strong>' : ''}${x.html}</div></div>`,
    )
    .join('');
  return `<div class="timeline">${!periods.length ? `<p class="muted">${TS.loading ? 'جارٍ تحميل مواقيت الصلاة…' : 'السعة تقديرية حتى تتوفر مواقيت الصلاة'}</p>` : ''}${rows || blank('لا مواعيد محددة')}${unplaced.length ? '<h4>بلا فترة محددة</h4>' + unplaced.join('') : ''}</div>`;
}
function viewCalendar() {
  const k = UI.calSel || todayKey(),
    p = plan(k),
    start = windowFor(k, 'week')[0];
  const title =
    UI.mode === 'month'
      ? MF.format(parseKey(k))
      : UI.mode === 'day'
        ? GF.format(parseKey(k))
        : GF.format(parseKey(start)) + ' – ' + GF.format(parseKey(shift(start, 6)));
  const tools = `<div class="pagehead"><h2>التخطيط</h2>${tabs('mode', [
    ['day', 'يوم'],
    ['week', 'أسبوع'],
    ['month', 'شهر'],
  ])}</div><div class="planTools">${smallButton('shiftDate', 'right', 'السابق', 'data-d="-1"')}<strong>${title}</strong>${smallButton('shiftDate', 'left', 'التالي', 'data-d="1"')}<button class="btn" data-act="cal-today">اليوم</button><span class="grow"></span>${addButton(k)}</div>`;
  if (UI.mode === 'month') return tools + monthView();
  if (UI.mode === 'week')
    return (
      tools +
      `<div class="weekGrid">${Array.from({ length: 7 }, (_, i) => {
        const date = shift(start, i),
          day = plan(date);
        return `<article class="panel" data-dropday="${date}"><button class="weekDay" data-act="dayView" data-k="${date}">${WD.format(parseKey(date))} ${parseKey(date).getDate()}</button><small class="${day.warnings.length ? 'over' : ''}">${day.warnings.length ? '⚠ ' : ''}${fmtMin(day.planned)}</small>${schedule(
          date,
        )
          .map(
            (t) =>
              `<button data-act="occurrence" class="weekTask" data-k="${date}" data-id="${esc(t.id)}" data-block="${esc(t.id)}" draggable="true">${bidi(t.title)}<small>${esc(t.beginTime || STAT[t.status])}</small></button>`,
          )
          .join('')}${smallButton('task-new', 'plus', 'إضافة مهمة', `data-due="${date}"`)}</article>`;
      }).join('')}</div>`
    );
  const slots = p.slots
    .map(
      (x) =>
        `<div class="slot"><button class="link" data-act="task-new" data-period="${x.k}" data-due="${k}">${ic('plus', 14)} ${x.name}</button><small class="${x.load > x.free ? 'over' : ''}">${fmtMin(x.load)} / ${fmtMin(x.free)}</small>${todayKey() === k && x.load && currentPeriod(new Civil()) && currentPeriod(new Civil()).k !== x.k ? `<button class="link" data-act="move-overdue" data-period="${x.k}">نقل للحالية</button>` : ''}</div>`,
    )
    .join('');
  const dayStart = +parseKey(k),
    dayEnd = +parseKey(shift(k, 1));
  const actual = records()
    .filter((r) => r.e > dayStart && r.s < dayEnd)
    .map(
      (r) =>
        `<p>${bidi(taskById(r.id)?.title || 'تركيز عام')} <bdi>${fmtClock(new Civil(Math.max(dayStart, r.s)))} – ${r.e >= dayEnd ? '24:00' : fmtClock(new Civil(r.e))}</bdi></p>`,
    )
    .join('');
  return (
    tools +
    warningLine(p) +
    `<div class="planGrid">${section('الجدول الزمني', timeline(k), `<button class="btn" data-act="breakEdit" data-k="${k}">${ic('cup')} استراحة</button>`)}<aside class="stack">${section('السعة اليومية', `<p>${fmtMin(p.planned)} مخططة من ${fmtMin(p.available)}</p>${bar((p.planned * 100) / Math.max(1, p.available))}<small>الفترات المرنة · المخطط / المتاح</small>${slots}<small>الفراغات بين المواعيد لا تخصم العمل المرن حتى تحجز وقته.</small>`)}${section('العمل المسجّل', actual || blank('لم تُسجّل جلسات'))}${k === todayKey() ? reviewHTML() : ''}<button class="btn" data-act="journal-open" data-k="${k}">مذكرة اليوم</button></aside></div>`
  );
}
function chooseDate(k) {
  UI.calSel = k;
  UI.calM = k.slice(0, 7) + '-01';
  render();
  calendarMonth(k);
}
ACT.shiftDate = (b) => {
  const n = Number(b.dataset.d),
    k = UI.calSel || todayKey(),
    d = parseKey(k);
  chooseDate(
    UI.mode === 'month'
      ? dkey(new Civil(d.getFullYear(), d.getMonth() + n, 1))
      : shift(k, n * (UI.mode === 'day' ? 1 : 7)),
  );
};
ACT.dayView = (b) => {
  UI.mode = 'day';
  chooseDate(b.dataset.k);
};
ACT.blockNew = (b) => openTask(null, { due: b.dataset.k, begin: b.dataset.begin, end: b.dataset.end });
ACT.breakEdit = (b) => {
  const { id, k } = b.dataset,
    x = breaksOn(k).find((r) => r.id === id);
  const form = $('#breakForm');
  form.dataset.id = id || '';
  form.dataset.k = k;
  $('#restStart').value = x?.start || '';
  $('#restEnd').value = x?.end || '';
  $('#removeBreak').hidden = !x;
  $('#breakDlg').showModal();
};
$('#breakForm').onsubmit = (e) => {
  e.preventDefault();
  const { k, id } = e.target.dataset;
  const start = $('#restStart').value,
    end = $('#restEnd').value,
    remove = e.submitter?.id === 'removeBreak';
  const rows = breaksOn(k).filter((x) => x.id !== id);
  if (!remove) {
    if (!start || end <= start) return alert('اختر فترة صحيحة للاستراحة');
    rows.push({ id: id || uid(), start, end });
    const p = plan(k, [], rows);
    if (p.warnings.length && !confirm(p.warnings.join(' · ') + '، هل تريد المتابعة؟')) return;
  }
  (S.settings.breaks ??= {})[k] = rows;
  save();
  $('#breakDlg').close();
  render();
};
ACT.closeBreak = () => $('#breakDlg').close();
document.addEventListener('dragstart', (e) => {
  const item = e.target.closest('[data-block]');
  if (item)
    e.dataTransfer.setData(
      'application/waqti',
      JSON.stringify({
        id: item.dataset.block,
        k: item.closest('[data-dropday]')?.dataset.dropday || UI.calSel || todayKey(),
      }),
    );
});
document.addEventListener('dragover', (e) => {
  if (e.target.closest('.gap,[data-dropday]')) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  const zone = e.target.closest('.gap,[data-dropday]'),
    raw = e.dataTransfer.getData('application/waqti');
  if (!zone || !raw) return;
  e.preventDefault();
  let source;
  try {
    source = JSON.parse(raw);
  } catch {
    return;
  }
  const t = taskById(source.id) || schedule(source.k).find((x) => x.id === source.id);
  if (!t) return;
  openTask(t.id, { draft: t.virtual ? t : null });
  $('#tDue').value = zone.dataset.dropday || UI.calSel || todayKey();
  if (zone.classList.contains('gap')) {
    const begin = zone.querySelector('button').dataset.begin;
    $('#beginTime').value = begin;
    $('#endTime').value = clockText(Math.min(1439, clockMin(begin) + (t.est || 30)));
  }
});
