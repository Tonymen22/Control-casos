const { test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const fs = require('node:fs');
const assert = require('node:assert/strict');
test('Solo administración puede dar de alta perfiles verificados, activos y libres', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const exec = (sql) => db.exec(sql);
  const id = (i) => '00000000-0000-0000-0000-00000000000' + i;
  await exec(`create schema auth; create role anon;create role authenticated;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean default false,is_sso_user boolean default false);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
  for (const f of ['supabase.sql', 'accesos.sql', 'accesos.sql']) await exec(fs.readFileSync(f, 'utf8'));
  await exec(`insert into auth.users(id,email,email_confirmed_at) values('${id(1)}','admin@example.com',now()),('${id(2)}','a@example.com',now()),('${id(3)}','b@example.com',null),('${id(4)}','c@example.com',now());
 insert into risk_access values('${id(1)}','${id(1)}','admin',null);
 insert into risk_workspace(owner_id,payload) values('${id(1)}','{"people":[{"id":"a","active":true},{"id":"b","active":false}],"researchers":[{"id":"c","active":true}],"cases":[{"id":"A","person":"a"},{"id":"B","person":"b"}],"departments":[],"types":[]}');
 set role authenticated;set test.uid='${id(2)}';`);
  const link = (email = 'a', role = 'risk', person = 'a') =>
    exec(`select public.risk_link_analyst('${email}@example.com','${role}','${person}')`);
  await assert.rejects(link(), /Sin permiso/);
  await exec(`set test.uid='${id(1)}'`);
  await assert.rejects(link('a', 'admin'), /Sin permiso/);
  await assert.rejects(link('a', 'risk', 'b'), /activa/);
  await assert.rejects(link('b'), /verificación/);
  await link('A');
  await assert.rejects(link('c'), /verificación/);
  await assert.rejects(link('a', 'research', 'c'), /verificación/);
  await link('c', 'research', 'c');
  await exec(`set test.uid='${id(2)}'`);
  assert.deepEqual((await db.query('select * from risk_workspace')).rows, []);
  assert.deepEqual((await db.query("select risk_my_cases()->'cases' as cases")).rows[0].cases, [
    { id: 'A', person: 'a' },
  ]);
  await exec('reset role;set role anon');
  await assert.rejects(link(), /permission denied/);
});
