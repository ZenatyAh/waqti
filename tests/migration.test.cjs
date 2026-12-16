const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
test('migration reruns, preserves historical rows, clips time, respects RLS and rejects cycles', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema auth;create table auth.users(id uuid primary key);
 create role authenticated;
 create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
 insert into auth.users values(auth.uid()),('00000000-0000-0000-0000-000000000002');`);
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
    await db.exec(`insert into projects(id,data) values('A','{}'),('B','{"parentId":"A"}');
 insert into sessions(id,data) values('s1','{"s":100,"e":200}'),('s2','{"s":150,"e":250}');
 insert into sessions(user_id,id,data) values('00000000-0000-0000-0000-000000000002','s3','{"s":100,"e":400}');`);
    for (let i = 0; i < 2; i++) await db.exec(readFileSync('supabase/migrations/001_planning.sql', 'utf8'));
    assert.equal((await db.query('select * from sessions')).rows.length, 3);
    await db.exec(
      'grant usage on schema auth to authenticated; grant select on sessions,waqti_ledger to authenticated;set role authenticated',
    );
    assert.equal(+(await db.query('select sum(e-s) n from waqti_ledger')).rows[0].n, 150);
    await db.exec('reset role');
    await assert.rejects(db.exec(`update projects set data='{"parentId":"B"}' where id='A'`), /Circular/);
  } finally {
    await db.close();
  }
});
