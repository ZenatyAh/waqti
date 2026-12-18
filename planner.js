'use strict';
const pathOf = (id) => Engine.lineage(S.projects, id);
const projectLabel = (p) =>
  pathOf(p.id)
    .map((x) => x.name)
    .join(' / ');
const inside = (id, parent) => (id || '') === parent || (!!parent && pathOf(id).some((x) => x.id === parent));
const active = (t) => ['todo', 'doing'].includes(t.status);
const shift = (k, n) => dkey(addDays(parseKey(k), n));
let renderLedger;
const records = () => renderLedger || Engine.ledger(S.sessions, S.timer);
function splitDays(s, e, visit) {
  while (s < e) {
    const k = dkey(new Civil(s)),
      next = Math.min(e, +parseKey(shift(k, 1)));
    if (!(next > s)) break;
    visit(k, s, next);
    s = next;
  }
}
let totals;
function taskSpent(t) {
  if (!totals) {
    totals = new Map(S.sessions.map((r) => [r.id, 0]));
    for (const r of Engine.ledger(S.sessions)) totals.set(r.id, (totals.get(r.id) || 0) + (r.e - r.s) / 1000);
  }
  if (S.timer?.taskId === t.id) return Engine.minutes(records().filter((r) => r.id === t.id)) * 60;
  return totals.get(t.id) ?? t.spent ?? 0;
}
const remaining = (t) => Math.max(0, (t.est || 0) - taskSpent(t) / 60);
function projMinutes(pid, from, to) {
  return Engine.minutes(
    records().filter((s) => inside(sessPid(s), pid)),
    from,
    to,
  );
}
function seriesOf(t) {
  return t.tplId ? taskById(t.tplId) : t.seriesId ? taskById(t.seriesId) : t;
}
function ruleOf(t) {
  if (t.rule) return t.rule;
  if (t.daily) return { start: t.since || todayKey(), repeat: 'daily', base: t };
  if (t.tplId || t.seriesId || t.nextId || !['daily', 'weekly'].includes(t.repeat)) return null;
  return {
    start: t.nextDue || t.origin || t.due || dkey(new Civil(t.created || Date.now())),
    repeat: t.repeat,
    base: t,
  };
}
function preview(t, k, rule = ruleOf(t)) {
  if (!rule || !Engine.occurs(rule, k)) return;
  const root = t.rid || t.id,
    id = root + (t.daily ? '@' : '~') + k;
  if (!t.daily && k === (t.origin || t.due)) return;
  const base = Engine.variant(rule, k);
  const x = {
    ...base,
    id,
    seriesId: t.id,
    origin: k,
    due: k,
    daily: false,
    must: !!t.daily,
    tplId: t.daily ? t.id : '',
    status: 'todo',
    pomos: 0,
    pushed: 0,
    spent: 0,
    doneAt: null,
    created: +parseKey(k),
    ex: false,
    _u: 0,
    subs: (base.subs || []).map((s) => ({ t: s.t, d: false })),
    attended: false,
  };
  for (const key of ['rule', 'nextDue', 'nextId', 'nextH', '_a', 'since', 'rid']) delete x[key];
  return x;
}
function schedule(k) {
  const list = [],
    ids = new Set(S.tasks.map((t) => t.id));
  for (const t of S.tasks) {
    if (t.ex) continue;
    if (!t.daily && t.due === k) list.push(t);
    const x = preview(t, k);
    if (x && !ids.has(x.id)) {
      list.push({ ...x, virtual: true });
      ids.add(x.id);
    }
  }
  return list;
}
function materialize(x) {
  if (taskById(x.id)) return;
  delete x.virtual;
  x._a = hsh(x);
  S.tasks.push(x);
}
function ensureRepeats() {
  const k = todayKey();
  let changed = false;
  for (const x of schedule(k))
    if (x.virtual) {
      materialize(x);
      changed = true;
    }
  return changed;
}
const clockMin = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
function breaksOn(k) {
  return S.settings.breaks?.[k] || [];
}
function plan(k, changes = [], breaks = breaksOn(k)) {
  const settings = S.settings;
  const replace = new Set(changes.map((t) => t.id));
  let tasks = schedule(k);
  if (k === todayKey())
    tasks.push(
      ...S.tasks
        .filter((t) => !t.ex && !t.daily && isToday(t) && t.due !== k)
        .map((t) => (t.due ? { ...t, beginTime: '', endTime: '' } : t)),
    );
  tasks = tasks
    .filter((t) => !replace.has(t.id))
    .concat(changes)
    .filter(active);
  const day = +parseKey(k),
    end = +parseKey(shift(k, 1));
  const minute = (d) => (+d - day) / 60000;
  const at = (v) => {
    const d = new Civil(day);
    d.setHours(...v.split(':').map(Number));
    return minute(d);
  };
  const periods = (periodsOn(new Civil(day)) || []).map((p) => ({
    ...p,
    start: minute(p.start),
    open: minute(p.start) + (p.from === 'sunrise' ? 0 : settings.prayerMin),
    end: minute(p.end),
  }));
  const rows = tasks.map((t) => ({
    ...t,
    left: remaining(t),
    ...(t.beginTime ? { begin: at(t.beginTime), finish: at(t.endTime) } : {}),
  }));
  for (const x of breaks) rows.push({ begin: at(x.start), finish: at(x.end), left: 0, rest: true });
  const actual = Engine.minutes(records(), day, end);
  const result = Engine.capacity(
    rows,
    periods,
    at(settings.workStart || '00:00'),
    settings.workEnd ? at(settings.workEnd) : minute(end),
    settings.limitMin ?? 480,
    settings.restMin ?? 10,
    actual,
    k === todayKey() ? minute(Date.now()) : 0,
  );
  if (tasks.some((t) => t.deadline && k > t.deadline)) result.warnings.push('بعد الموعد النهائي');
  if (rows.some((t) => t.begin != null && t.finish <= t.begin))
    result.warnings.push('موعد غير صالح في المنطقة الزمنية');
  if (rows.some((t) => t.begin != null && t.left > t.finish - t.begin))
    result.warnings.push('الوقت المتوقع أطول من الموعد');
  return { ...result, actual, tasks };
}
function approve(changes, k) {
  if (!changes.some(active) || !k) return true;
  if (k < todayKey() && changes.every((t) => !t.beginTime)) k = todayKey();
  const p = plan(k, changes);
  if (!p.slots.length && changes.some((t) => t.period || t.beginTime))
    p.warnings.push('مواقيت الصلاة غير متاحة للتحقق');
  const settings = S.settings;
  const inWindow =
    (!settings.priorityFrom || k >= settings.priorityFrom) &&
    (!settings.priorityTo || k <= settings.priorityTo);
  const low = p.tasks.filter((t) => PO[t.prio] > PO[settings.priorityLevel || 'high']);
  if (
    inWindow &&
    p.tasks.some((t) => t.prio === 'urgent') &&
    low.reduce((n, t) => n + remaining(t), 0) > p.available / 2
  )
    p.warnings.push('أجّل العمل الأقل أولوية لحماية المهام الحرجة');
  if (!p.warnings.length) return true;
  const t = changes.find(active);
  let advice = 'قسّم المهمة على أيام أو أجّل الأقل أولوية أو خفّض الحمل.';
  for (let i = 0; i < 8; i++) {
    const date = shift(k, i);
    if (t.deadline && date > t.deadline) break;
    const q = plan(date, [{ ...t, period: '', beginTime: '' }]);
    const slot = q.slots.find(
      (s) => s.free - s.load >= remaining(t) && s.end > (Date.now() - parseKey(date)) / 60000,
    );
    if (slot && !q.warnings.length) {
      advice += ' اقتراح مرن: ' + date + ' ' + slot.name;
      break;
    }
  }
  return confirm(k + ' · ' + p.warnings.join('، ') + '\n' + advice + '\nهل تريد الحفظ رغم ذلك؟');
}
function windowFor(k, cycle) {
  const d = parseKey(k);
  if (cycle === 'week') {
    const a = shift(k, -((d.getDay() + 1) % 7));
    return [a, shift(a, 7)];
  }
  if (cycle === 'month')
    return [k.slice(0, 7) + '-01', dkey(new Civil(d.getFullYear(), d.getMonth() + 1, 1))];
  return [k, shift(k, 1)];
}
function goalMatch(g, t) {
  if (!t || t.daily || t.ex) return false;
  const id = g.src.slice(2);
  return g.src === 'linked'
    ? t.goalId === g.id
    : g.src.startsWith('p:')
      ? inside(t.projectId, id)
      : t.cat === id;
}
function goalVal(g) {
  if (g.paused || (g.archived && g.frozen != null)) return g.frozen ?? 0;
  const k = g.due && g.due < todayKey() ? g.due : todayKey();
  const [a, b] = windowFor(k, g.cycle);
  const from = Math.max(g.start ? +parseKey(g.start) : g.created || 0, g.cycle ? +parseKey(a) : 0);
  const to = Math.min(
    g.due ? +parseKey(shift(g.due, 1)) : Infinity,
    g.cycle ? +parseKey(b) : Infinity,
    Date.now() + 1,
  );
  if (goalManual(g) && g.start && g.start > todayKey()) return 0;
  if (goalManual(g)) return g.cycle ? g.values?.[a] || 0 : g.current || 0;
  if (g.src.startsWith('h:'))
    return Object.entries(habitById(g.src.slice(2))?.done || {}).filter(
      ([day, yes]) => yes && +parseKey(day) >= from && +parseKey(day) < to,
    ).length;
  if (g.measure === 'hours')
    return (
      Engine.minutes(
        records().filter((r) => goalMatch(g, taskById(r.id))),
        from,
        to,
      ) / 60
    );
  return S.tasks.filter(
    (t) =>
      goalMatch(g, t) &&
      t.status === 'done' &&
      t.doneAt >= from &&
      t.doneAt < to &&
      (g.measure !== 'milestone' || (t.milestone && t.goalId === g.id)) &&
      (g.measure !== 'attendance' || t.attended),
  ).length;
}
