const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Civil, zone, occurs, variant, ledger, minutes, lineage, capacity } = require('../engine.js');
test('civil time independent of device, spring/fall boundaries', () => {
  zone('America/New_York');
  assert.equal(new Civil(2026, 2, 9) - new Civil(2026, 2, 8), 23 * 3600000);
  assert.equal(new Civil(2026, 10, 2) - new Civil(2026, 10, 1), 25 * 3600000);
  zone('Asia/Tokyo');
  assert.equal(new Civil(Date.parse('2026-01-01T16:00Z')).getDate(), 2);
});
test('recurrence uses civil weeks, inclusive bounds and overrides', () => {
  const r = {
    repeat: 'weekly',
    every: 2,
    start: '2026-12-06',
    until: '2026-12-22',
    days: [0, 2],
    base: { est: 180 },
    variants: { 2: { est: 300, period: 'asr' } },
  };
  assert.ok(occurs(r, '2026-12-06'));
  assert.ok(!occurs(r, '2026-12-13'));
  assert.ok(occurs(r, '2026-12-22'));
  assert.ok(!occurs(r, '2027-01-03'));
  assert.deepEqual(variant(r, '2026-12-22'), { est: 300, period: 'asr' });
  assert.ok(!occurs({ ...r, paused: true }, '2026-12-22'));
  assert.ok(occurs({ repeat: 'monthly', start: '2026-01-31' }, '2026-03-31'));
  assert.ok(!occurs({ repeat: 'monthly', start: '2026-01-31' }, '2026-02-28'));
});
test('ledger keeps originals, deduplicates retries, clips before aggregation', () => {
  const a = { s: 0, e: 120000, i: 'a' },
    rows = [a, a, { s: 60000, e: 180000, i: 'b' }];
  assert.equal(minutes(ledger(rows)), 3);
  assert.equal(minutes(ledger(rows), 30000, 90000), 1);
  assert.equal(rows[2].s, 60000);
});
test('historical hierarchy traversal terminates even on malformed import', () => {
  assert.equal(
    lineage(
      [
        { id: 'a', parentId: 'b' },
        { id: 'b', parentId: 'a' },
      ],
      'b',
    ).length,
    2,
  );
});
test('capacity reservations, overlapping appointments, daily ceiling', () => {
  const p = capacity(
    [
      { begin: 0, finish: 45 },
      { begin: 30, finish: 60 },
      { period: 'p', left: 55 },
    ],
    [{ k: 'p', name: 'p', start: 0, open: 10, end: 120 }],
    0,
    120,
    100,
    10,
    20,
  );
  assert.equal(p.booked, 60);
  assert.equal(p.slots[0].free, 50);
  assert.equal(p.available, 80);
  assert.equal(p.warnings.length, 4);
});
test('breaks reserve clock time without counting as productive minutes', () => {
  const rows = [
    { begin: 60, finish: 90, rest: true },
    { begin: 90, finish: 120 },
  ];
  const days = [{ start: 0, open: 10, end: 180, k: 'am', name: 'morning' }];
  const p = capacity(rows, days, 0, 180, 480, 5);
  assert.equal(p.slots[0].free, 105);
  assert.equal(p.planned, 30);
  assert.equal(p.available, 135);
  assert.equal(capacity(rows, [], 0, 180, 480, 5).available, 145);
});
