// Modelo mínimo de contrato, exclusivamente en memoria. No carga configuración del proyecto.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');

test('Una revisión obsoleta no publica dos veces el mismo número en el modelo de escritura', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create table snapshots (id int primary key, revision bigint not null, payload jsonb not null);
    insert into snapshots values (1,1,'{"cases":[]}');
  `);
  const read = async () => (await db.query('select revision,payload from snapshots where id=1')).rows[0];
  const write = async (row, name) => {
    const cases = [...row.payload.cases, {name, number:row.payload.cases.length+1}];
    const result = await db.query(
      'update snapshots set payload=$1::jsonb,revision=revision+1 where id=1 and revision=$2 returning revision',
      [JSON.stringify({cases}),row.revision]
    );
    return result.rows.length;
  };
  const a = await read(), b = await read();
  assert.equal(await write(a,'A'),1);
  assert.equal(await write(b,'B'),0);
  assert.equal(await write(a,'A'),0);
  assert.equal(await write(await read(),'B'),1);
  assert.deepEqual((await read()).payload.cases,[{name:'A',number:1},{name:'B',number:2}]);
});

test('Una transacción sintética con error de validación deja intacto el estado previo', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec('create table events (id integer primary key, seq int check (seq>0))');
  await assert.rejects(db.transaction(async tx => {
    await tx.query('insert into events values (1,1)');
    await tx.query('insert into events values (2,0)');
  }), {code:'23514'});
  assert.deepEqual((await db.query('select id from events')).rows,[]);
});
