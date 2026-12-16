'use strict';
// Snapshots are fingerprints of the last agreed document. JSONB can reorder keys.
function hsh(o) {
  const s = JSON.stringify(o, (k, v) => {
    if (k === '_u' || k === '_a') return undefined;
    if (v && typeof v === 'object' && !Array.isArray(v))
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((key) => [key, v[key]]),
      );
    return v;
  });
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h + ':' + s.length;
}
function upgradeSnapshots() {
  if (S.sync.canonical) return;
  for (const c of COLS) {
    for (const [id, d] of entries(c)) {
      const old = legacyHash(d);
      if (S.sync.snap[c][id] === old) S.sync.snap[c][id] = hsh(d);
      if (d._a === old) d._a = hsh(d);
    }
  }
  S.sync.last = {};
  S.sync.canonical = true;
}
function currentAccount() {
  if (!CLOUD.user || S.sync.owner !== CLOUD.user.id || stale)
    throw Error('توقف الحفظ لحماية البيانات المحلية');
  return CLOUD.user.id;
}
function mergeRemote(c, r, local = new Map(entries(c)).get(r.id)) {
  const d = r.data || {},
    id = r.id,
    snap = S.sync.snap[c],
    base = snap[id];
  const localHash = local ? hsh(local) : undefined,
    remoteHash = r.deleted ? undefined : hsh(d);
  const versions = (S.sync.versions[c] ??= {});
  const known = versions[id] === r.updated_at;
  const auto = local && local._a === localHash;
  if (known && base === remoteHash) return;
  if (document.querySelector('dialog[open]') && localHash !== remoteHash)
    throw Error('أغلق نافذة التعديل ثم أعد المزامنة');
  const freshSettings = c === 'settings' && !base && localHash === hsh(DEF().settings);
  const conflict =
    localHash !== base && localHash !== remoteHash && remoteHash !== base && !auto && !freshSettings;
  if (conflict || (!known && r.deleted && local && !base && !auto)) {
    CLOUD.conflict = { c, r };
    throw Error('تعارض مزامنة. راجع النسختين في الإعدادات');
  }
  versions[id] = r.updated_at;
  if (base === remoteHash && !auto) return;
  if (remoteHash === undefined) {
    removeLocal(c, id);
    delete snap[id];
  } else {
    if (localHash !== remoteHash) applyRemote(c, id, d);
    snap[id] = remoteHash;
  }
  CLOUD.changed = true;
}
async function pullAll() {
  for (const c of COLS) {
    let since = S.sync.last[c] || '1970-01-01T00:00:00Z',
      offset = 0,
      last = since;
    for (;;) {
      const q = await CLOUD.sb
        .from(c)
        .select('id,data,deleted,updated_at')
        .eq('user_id', currentAccount())
        .gte('updated_at', since)
        .order('updated_at')
        .order('id')
        .range(offset, offset + 499);
      currentAccount();
      if (q.error && OPT_COLS.includes(c) && noTable(q.error)) {
        CLOUD.missing.add(c);
        break;
      }
      if (q.error) throw q.error;
      const rows = q.data || [],
        map = new Map(entries(c));
      for (const row of rows) {
        mergeRemote(c, row, map.get(row.id));
        last = row.updated_at;
      }
      if (rows.length < 500) break;
      offset += rows.length;
    }
    S.sync.last[c] = last;
  }
}
async function pushAll() {
  const user_id = currentAccount();
  for (const c of COLS) {
    if (CLOUD.missing.has(c)) continue;
    const dl = dirtyList(c),
      snap = S.sync.snap[c],
      versions = (S.sync.versions[c] ??= {});
    const inserts = [];
    for (const [id, d] of [...dl.ch, ...(c === 'sessions' ? [] : dl.dels.map((id) => [id, null, null]))]) {
      currentAccount();
      const row = { user_id, id, data: d ? structuredClone(d) : { _u: Date.now() }, deleted: !d };
      if (!versions[id]) {
        if (!d) throw Error('يلزم سحب السجل قبل الحذف');
        inserts.push(row);
        continue;
      }
      const q = await CLOUD.sb
        .from(c)
        .update(row)
        .eq('user_id', user_id)
        .eq('id', id)
        .eq('updated_at', versions[id])
        .select('updated_at');
      currentAccount();
      if (q.error) throw q.error;
      if (q.data.length !== 1) {
        delete S.sync.last[c];
        throw Error('تغيّر السجل. أعد المزامنة لمراجعته');
      }
      versions[id] = q.data[0].updated_at;
      if (d) snap[id] = hsh(row.data);
      else delete snap[id];
    }
    for (let i = 0; i < inserts.length; i += 400) {
      currentAccount();
      const batch = inserts.slice(i, i + 400);
      const q = await CLOUD.sb.from(c).insert(batch).select('id,updated_at');
      currentAccount();
      if (q.error) {
        if (q.error.code === '23505') delete S.sync.last[c];
        throw q.error;
      }
      const byId = new Map(batch.map((row) => [row.id, row.data]));
      for (const row of q.data) {
        versions[row.id] = row.updated_at;
        snap[row.id] = hsh(byId.get(row.id));
      }
    }
  }
}
function showConflict() {
  if (!CLOUD.conflict) return '';
  const { c, r } = CLOUD.conflict;
  const display = (d) => esc(JSON.stringify(d ?? 'محذوف', null, 2));
  return (
    '<section class="panel planning"><h3>تعارض في ' +
    esc(c) +
    '</h3><details><summary>على الجهاز</summary><pre>' +
    display(new Map(entries(c)).get(r.id)) +
    '</pre></details><details><summary>في السحابة</summary><pre>' +
    display(r.deleted ? null : r.data) +
    '</pre></details><button class="btn" data-act="resolve">احتفظ بنسخة الجهاز</button><button class="btn" data-act="resolve" data-remote="1">اعتمد السحابة</button></section>'
  );
}
ACT.resolve = (b) => {
  if (!CLOUD.conflict || !confirm('تأكيد اختيار النسخة؟')) return;
  currentAccount();
  const { c, r } = CLOUD.conflict;
  S.sync.versions[c][r.id] = r.updated_at;
  if (r.deleted) delete S.sync.snap[c][r.id];
  else S.sync.snap[c][r.id] = hsh(r.data);
  if (b.dataset.remote) {
    if (r.deleted) removeLocal(c, r.id);
    else applyRemote(c, r.id, r.data);
  }
  CLOUD.conflict = null;
  save();
  render();
};
function tabConflict() {
  stale = true;
  if ($('#tabConflict')) return false;
  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.id = 'tabConflict';
  panel.role = 'alert';
  panel.innerHTML =
    'تغيّرت البيانات في تبويب آخر. توقّف الحفظ هنا. <button class="btn" data-act="export">تصدير نسختي</button> <button class="btn" data-act="refresh">تحميل أحدث نسخة</button>';
  document.body.prepend(panel);
  return false;
}
ACT.refresh = () => location.reload();
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || e.newValue === snapshot) return;
  if (
    stale ||
    CLOUD.busy ||
    SAVE_ERR ||
    document.querySelector('dialog[open],input:focus,textarea:focus,select:focus') ||
    !e.newValue
  )
    return tabConflict();
  try {
    const next = adopt(JSON.parse(e.newValue));
    if (next.sync.owner !== S.sync.owner) return tabConflict();
    snapshot = e.newValue;
    S = next;
    upgradeSnapshots();
    render();
  } catch {
    tabConflict();
  }
});
upgradeSnapshots();
