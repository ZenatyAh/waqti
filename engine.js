'use strict';
// Instants stay in epoch milliseconds. Calendar constructors and setters use
// the selected civil zone. In a DST gap advance by the size of the gap.
const Engine = (() => {
  let formatter;
  function zone(name) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: name || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  }
  zone('');
  function wall(ms) {
    const p = {};
    for (const { type, value } of formatter.formatToParts(ms)) p[type] = Number(value);
    return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, ms % 1000));
  }
  function instant(target) {
    let ms = target;
    for (let i = 0; i < 4; i++) {
      const diff = target - +wall(ms);
      if (!diff) return ms;
      ms += diff;
    }
    return ms;
  }
  class Civil extends Date {
    constructor(...args) {
      super(
        args.length < 2
          ? args.length
            ? +args[0]
            : Date.now()
          : instant(Date.UTC(args[0], args[1], ...args.slice(2))),
      );
    }
    getFullYear() {
      return wall(+this).getUTCFullYear();
    }
    getMonth() {
      return wall(+this).getUTCMonth();
    }
    getDate() {
      return wall(+this).getUTCDate();
    }
    getDay() {
      return wall(+this).getUTCDay();
    }
    getHours() {
      return wall(+this).getUTCHours();
    }
    getMinutes() {
      return wall(+this).getUTCMinutes();
    }
    setDate(n) {
      return this.setTime(instant(wall(+this).setUTCDate(n)));
    }
    setHours(h, m = 0, s = 0, ms = 0) {
      return this.setTime(instant(wall(+this).setUTCHours(h, m, s, ms)));
    }
  }
  function lineage(projects, id) {
    const seen = new Set(),
      path = [];
    while (id && !seen.has(id)) {
      seen.add(id);
      const p = projects.find((x) => x.id === id);
      if (!p) break;
      path.unshift(p);
      id = p.parentId;
    }
    return path;
  }
  // Resolve overlapping devices before filtering by project or task.
  // Earlier start owns the intersection. Raw records are never rewritten.
  function ledger(sessions, timer = null, now = Date.now()) {
    const rows = sessions.slice(),
      seen = new Set(),
      result = [];
    if (timer) rows.push({ i: timer.i || 'live', id: timer.taskId, s: timer.startedAt, e: now });
    rows.sort((a, b) => a.s - b.s || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0));
    let end = 0;
    for (const row of rows) {
      if (seen.has(row.i) || !Number.isFinite(row.s) || !Number.isFinite(row.e) || row.e <= row.s) continue;
      seen.add(row.i);
      const s = Math.max(row.s, end);
      if (row.e > s) result.push({ ...row, s });
      end = Math.max(end, row.e);
    }
    return result;
  }
  function minutes(rows, from = 0, to = Infinity) {
    return rows.reduce((n, r) => n + Math.max(0, Math.min(to, r.e) - Math.max(from, r.s)), 0) / 60000;
  }
  function occurs(rule, k) {
    const { start, until, paused, resume, repeat, days = [], every = 1 } = rule;
    if (!start || k < start || paused || k < resume || k > (until || '9999-12-31')) return false;
    const a = new Date(start + 'T00:00Z'),
      b = new Date(k + 'T00:00Z');
    const diff = (+b - +a) / 86400000;
    if (repeat === 'daily') return diff % every === 0;
    if (repeat === 'monthly')
      return (
        a.getUTCDate() === b.getUTCDate() &&
        ((b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth()) % every === 0
      );
    if (repeat !== 'weekly') return false;
    return (
      (days.length ? days : [a.getUTCDay()]).includes(b.getUTCDay()) &&
      Math.floor((diff + ((a.getUTCDay() + 1) % 7)) / 7) % every === 0
    );
  }
  function variant(rule, k) {
    const day = new Date(k + 'T00:00Z').getUTCDay();
    return { ...rule.base, ...rule.variants?.[day] };
  }
  function capacity(tasks, periods, start, end, limit, rest, actual = 0, elapsed = 0) {
    const warnings = [],
      slots = [],
      fixed = tasks.filter((t) => t.begin != null).sort((a, b) => a.begin - b.begin);
    let last = -Infinity,
      booked = 0,
      restTime = 0;
    for (const t of fixed) {
      if (t.begin < last) warnings.push('تداخل مواعيد');
      if (t.begin < start || t.finish > end) warnings.push('موعد خارج ساعات العمل');
      if (periods.some((p) => t.begin < p.open && t.finish > p.start)) warnings.push('موعد أثناء الصلاة');
      const duration = Math.max(0, t.finish - Math.max(last, t.begin, elapsed));
      if (t.rest) restTime += duration;
      else booked += duration;
      last = Math.max(last, t.finish);
    }
    for (const p of periods) {
      const a = Math.max(start, p.open, elapsed),
        b = Math.min(end, p.end);
      let cursor = a,
        free = 0;
      for (const t of fixed) {
        free += Math.max(0, Math.min(b, t.begin) - cursor);
        cursor = Math.max(cursor, t.finish);
      }
      free = Math.max(0, free + Math.max(0, b - cursor) - rest);
      const load = tasks.filter((t) => t.begin == null && t.period === p.k).reduce((s, t) => s + t.left, 0);
      if (load > free) warnings.push(p.name + ' فوق السعة');
      slots.push({ ...p, free, load });
    }
    const planned = booked + tasks.filter((t) => t.begin == null).reduce((s, t) => s + t.left, 0);
    const available = Math.min(
      Math.max(0, limit - actual),
      periods.length
        ? booked + slots.reduce((s, p) => s + p.free, 0)
        : Math.max(0, end - Math.max(start, elapsed) - rest - restTime),
    );
    if (planned > available) warnings.push('تجاوز سعة اليوم');
    return { warnings: [...new Set(warnings)], planned, available, slots, booked };
  }
  return { zone, Civil, lineage, ledger, minutes, occurs, variant, capacity };
})();
if (typeof module !== 'undefined') module.exports = Engine;
