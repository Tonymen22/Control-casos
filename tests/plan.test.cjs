const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

test('Criterios de vinculación y cierre anual', async () => {
  const { prepareImport, candidates, evaluate } = await import('../plan-data.js');
  const matrix = { id: 'm', topic: 'Autenticación de red', closed: true, closedAt: '2026-01-02' };
  const follow = {
    id: 'f',
    topic: 'Seguimiento de red',
    sourceMatrixId: 'm',
    closed: true,
    closedAt: '2026-06-03',
  };
  const opts = (stages) =>
    candidates(
      stages.map((group) => ({ record: group[0], stages: group })),
      () => '',
      () => 'ref',
      (x) => x.id === 'f',
    );
  const row = { title: 'AUTENTICACION DE RED.', year: 2026, term: 1, due: '2026-04-30', caseId: 'm' };
  const linked = opts([[matrix, follow]]);
  assert.equal(prepareImport([row], [], linked)[0].auto.id, 'm');
  assert.equal(prepareImport([{ ...row, title: 'Autenticación' }], [], linked)[0].auto, null);
  assert.equal(prepareImport([row], [], opts([[matrix], [{ ...matrix, id: 'other' }]]))[0].auto, null);
  assert.equal(prepareImport([row], [row], linked).length, 0);
  const score = (list, asOf = '2026-12-30') => evaluate([row], list, asOf)[0];
  assert.equal(score(opts([[matrix]])).state, 'waiting');
  assert.equal(score([]).state, 'missing');
  assert.equal(score(linked).state, 'done');
  assert.equal(score(linked).onTime, false);
  assert.equal(score(linked, '2026-03-01').state, 'unknown');
  assert.equal(score(opts([[matrix, { ...follow, closedAt: '2025-04-01' }]])).state, 'outside');
  assert.equal(score(opts([[matrix, { ...follow, closed: false }]])).state, 'active');
  assert.ok(
    evaluate([row, { ...row, caseId: 'f' }], linked, '2026-12-31').every(
      (x) => x.duplicate && x.state === 'missing',
    ),
  );
});

test('Carga, edición, generación y exportación del plan sin tocar casos', async (t) => {
  const fixture = process.env.PLAN_FIXTURE;
  const pack = fixture
    ? JSON.parse(fs.readFileSync(fixture))
    : {
        format: 'riesgos-plan-1',
        rows: Array.from({ length: 10 }, (_, i) => ({
          title:
            ['Control de inventarios', 'Adquisiciones y compras', 'Control de accesos', 'Infraestructura'][i] ||
            'Proyecto de ejemplo ' + i,
          term: i < 4 ? 1 : i < 6 ? 2 : 3,
          year: i === 9 ? 2027 : 2026,
          person: 'Ana Ruiz',
          department: 'Proyectos',
          number: i + 1,
          index: i * 6 + 4,
          risks: 5,
          times: [
            ['2026-01-01', '2026-04-30'],
            ['', ''],
            ['', ''],
            ['', ''],
            ['', ''],
            ['', i ? '' : '2026-03-09'],
          ],
          status: i ? 'No iniciado' : 'Entregado',
        })),
      };
  const titles = pack.rows.map((r) => r.title);
  const matrix = (i, topic) => ({
    id: String(i),
    topic,
    number: 'C-' + (500 + i),
    matrix: 'MRT-' + (10 + i) + '-2026',
    type: 'matrix',
    department: 'a',
    person: 'a',
    office: 'REF-' + i,
    assigned: '2026-01-01',
    closed: true,
    closedAt: '2026-01-24',
  });
  const cases = [
    matrix(1, titles[0]),
    matrix(2, titles[1]),
    matrix(3, titles[2]),
    matrix(4, 'Otro asunto'),
    matrix(5, 'Bodega de repuestos'),
    ...[1, 2].map((i) => ({
      ...matrix(10 + i, titles[i - 1]),
      sourceMatrixId: String(i),
      type: 'followup',
      closed: i === 1,
      closedAt: i === 1 ? '2026-03-09' : '',
      followupNumber: 'SEG-0' + i + '-2026',
    })),
  ];
  let payload = {
      cases,
      people: [{ id: 'a', name: 'Ana Ruiz', active: true }],
      types: [
        { id: 'matrix', name: 'Matriz', mode: 'matrix' },
        { id: 'followup', name: 'Seguimiento', mode: 'followup' },
      ],
      departments: [{ id: 'a', name: 'Proyectos', active: true }],
      researchers: [],
    },
    revision = 1;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => b.close());
  const p = await b.newPage({ serviceWorkers: 'block', viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on('pageerror', (err) => {
    console.error(err);
    errors.push(err.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text());
  });
  await p.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
  await p.exposeFunction('workspace', (update) => {
    if (update) {
      assert.equal(update.revision, revision + 1);
      payload = update.payload;
      revision++;
    }
    return { data: { payload, revision } };
  });
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    const js = (body) =>
      r.fulfill({ body, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
    if (u.hostname === 'cdn.jsdelivr.net')
      return js(`export function createClient(){return {
 auth:{onAuthStateChange(fn){fn('INITIAL_SESSION',{user:{id:'1',email:'demo@example.com'}})}},
 rpc(){return {data:{version:1,items:[],cleanupNeeded:false}}},
 from(n){let update;return {select(){return this},eq(){return this},update(v){update=v;return this},maybeSingle(){return n==='risk_access'?{data:{role:'admin'}}:workspace(update)}}}
 }}`);
    if (u.hostname !== 'app.test') return r.abort();
    if (u.pathname === '/supabase-config.js')
      return js('export const projectUrl="https://example.test",publishableKey="test"');
    return r.fulfill({ path: path.resolve('.' + u.pathname) });
  });
  const click = (s) => p.locator(s).first().click();
  const shot = async (n) => {
    if (process.env.PLAN_SHOTS) await p.screenshot({ path: path.join(process.env.PLAN_SHOTS, n + '.png') });
  };
  const submit = async () => click('dialog [type=submit]');
  const launch = async () => {
    await p.goto('https://app.test/index.html');
    await click('nav [data-view=plan]');
    await p.waitForSelector('.plan');
  };
  const check = async () => {
    for (const width of [1440, 1024, 820, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 900 });
      const extra = await p.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('dialog[open]')].map(
          (e) => e.scrollWidth - e.clientWidth,
        ),
      );
      assert.ok(
        extra.every((x) => x <= 1),
        width + ' px: ' + extra,
      );
      if (width === 390) await shot('mobile' + (await p.locator('dialog[open]').count()));
    }
    await p.setViewportSize({ width: 1440, height: 960 });
  };
  const upload = async (input) => {
    await click('[data-plan=import]');
    await p.setInputFiles('dialog input[type=file]', input);
    await submit();
  };
  const jsonFile = {
    name: 'Planes.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  };
  await launch();
  const sample = await p.evaluate(async () => {
    const { buildWorkbook, buildMinutesWorkbook, readMinutesBaseline } = await import('./minutas-excel.js?v=32');
    const { readPlan } = await import('./plan-data.js?v=32');
    const columns = Array.from({ length: 10 }, (_, i) => [i === 1 ? 'Plan de trabajo 2027' : '', 30]);
    const rows = [
      ['', '', 'Matriz de riesgos', '', '', '', '', 'Informe de Primer Cuatrimestre'],
      [
        '',
        1,
        'Prueba de matriz de riesgos',
        7,
        'Ana',
        'Inicio',
        'Pruebas',
        '2026-01-05',
        '2026-04-30',
        'carpeta 12345678901',
      ],
      ...Array.from({ length: 5 }, (_, i) => [
        '',
        '',
        '',
        '',
        '',
        'Actividad',
        '',
        '',
        i === 4 ? 'texto' : '',
        i === 0 ? 'Entregado' : '',
      ]),
    ];
    const [row] = await readPlan(new File([buildWorkbook([{ name: 'Plan 2026', columns, rows }])], 'plan.xlsx'));
    const file = new File(
      [
        buildMinutesWorkbook('2026-01', [
          {
            number: 1,
            date: '2026-01-10',
            identifier: 'DRIGCT-RT-1-2026',
            topic: 'Ejemplo',
            person: 'Ana',
          },
        ]),
      ],
      'minutas.xlsx',
    );
    const { last } = await readMinutesBaseline(file, '2026-02');
    return { row, last };
  });
  assert.equal(sample.last.date, '2026-01-10');
  assert.equal(sample.row.due, '2027-04-30');
  assert.equal(sample.row.source.warnings.length, 2);
  assert.equal(sample.row.source.hint, '12345678901');
  assert.ok(!JSON.stringify(sample).includes('carpeta'));
  await upload(process.env.PLAN_ORIGINALS ? fs.globSync(process.env.PLAN_ORIGINALS) : jsonFile);
  await p.waitForSelector('.plan-preview');
  assert.equal(await p.locator('[name=include]').count(), titles.length);
  await shot('preview');
  await check();
  await submit();
  await p.waitForSelector('.plan-stats');
  assert.equal(payload.workPlan.length, titles.length);
  assert.equal(payload.workPlan.filter((r) => r.caseId).length, 3);
  assert.equal(await p.locator('.plan-done b').innerText(), '1');
  assert.equal(await p.locator('.plan-waiting b').innerText(), '1');
  assert.equal(await p.locator('.plan-active b').innerText(), '1');
  await p.waitForSelector('.plan-row [data-start-followup="3"]');
  await shot('overview');
  await check();
  await p.selectOption('#plan-status', 'originalWaiting');
  assert.equal(
    await p.locator('.plan-row').count(),
    pack.rows.filter((r) => r.year === 2026 && r.status === 'No iniciado').length,
  );
  if (fixture) {
    assert.equal(payload.workPlan.filter((r) => r.year === 2027 && !r.due).length, 2);
    assert.equal(payload.workPlan.filter((r) => r.year === 2026 && r.source.warnings.length).length, 5);
    assert.equal(payload.workPlan.filter((r) => r.year === 2027 && r.start.startsWith('2027-')).length, 14);
  }
  await p.selectOption('#plan-status', 'all');
  await click('[data-plan-filter=missing]');
  await click('[data-plan-edit]');
  await p.fill('#plan-lookup', 'REF-4');
  await click('[data-pick="4"]');
  await shot('edit');
  await check();
  await submit();
  await p.waitForSelector('dialog', { state: 'hidden' });
  assert.equal(payload.workPlan.filter((r) => r.caseId).length, 4);
  assert.equal(await p.inputValue('#plan-status'), 'missing');
  await launch();
  await upload(jsonFile);
  await p.waitForSelector('dialog .error:not(:empty)');
  assert.match(await p.innerText('dialog .error'), /ya figuran/);
  await p.keyboard.press('Escape');
  await p.selectOption('#plan-year', '2027');
  assert.equal(await p.locator('.plan-row').count(), pack.rows.filter((r) => r.year === 2027).length);
  await click('[data-plan=generate]');
  await p.fill('#plan-find', 'repuestos');
  await p.check('#plan-bulk');
  await submit();
  await p.waitForSelector('dialog', { state: 'hidden' });
  assert.equal(payload.workPlan.at(-1).caseId, '5');
  const download = p.waitForEvent('download');
  await click('[data-plan=export]');
  const excel = await download;
  assert.equal(excel.suggestedFilename(), 'Plan_de_trabajo_2027.xlsx');
  const sheets = await p.evaluate(
    async (bytes) => {
      const { readExcel } = await import('./minutas-excel.js?v=32');
      const { sheets } = await readExcel(new File([new Uint8Array(bytes)], 'reporte.xlsx'));
      return sheets;
    },
    [...fs.readFileSync(await excel.path())],
  );
  assert.equal(sheets.length, 2);
  assert.equal(+sheets[0].at(-1).cells.B, pack.rows.filter((r) => r.year === 2027).length + 1);
  assert.ok(sheets[1].some((r) => r.cells.B === 'Bodega de repuestos' && r.cells.H === 'Sin iniciar'));
  await click('[data-plan=new]');
  await p.fill('dialog [name=title]', 'Nueva matriz manual');
  await submit();
  await p.waitForSelector('dialog', { state: 'hidden' });
  assert.equal(payload.workPlan.at(-1).title, 'Nueva matriz manual');
  await p.setViewportSize({ width: 390, height: 820 });
  await click('[data-view=cases]');
  await click('[data-more]');
  await click('dialog [data-view=plan]');
  await p.waitForSelector('.plan');
  assert.deepEqual(payload.cases, cases);
  assert.deepEqual(errors, []);
});
