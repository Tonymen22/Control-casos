// Prueba de integración local. No lee credenciales ni llama a Supabase.
const { test } = require('node:test');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { chromium } = require('playwright');
const fs = require('node:fs');
test('Revisión y corrección de DOCX entre analista y administrador con permisos de PostgreSQL', async (t) => {
  const db = new PGlite();
  const q = async (sql, p = []) => (await db.query(sql, p)).rows;
  t.after(() => db.close());
  await db.exec(`create schema auth; create role anon;create role authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,metadata jsonb, primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant all on storage.objects to authenticated;`);
  for (let f of ['supabase.sql', 'revisiones.sql', 'revisiones.sql']) await db.exec(fs.readFileSync(f, 'utf8'));

  await db.exec(fs.readFileSync('tests/revisiones.sql', 'utf8'));
  const { zipSync, strToU8 } = await import(resolve('fflate.js'));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--lang=es-419'] });
  t.after(() => browser.close());
  const admin = '00000000-0000-0000-0000-000000000001';
  const analyst = '00000000-0000-0000-0000-000000000002';
  const people = ['María López', 'Carlos Gómez', 'Andrés Soto', 'Ana Torres'].map((name, i) => ({
    id: String(i + 2),
    name,
    active: true,
  }));
  const types = ['matrix', 'research', 'followup'].map((mode, i) => ({
    mode,
    id: mode,
    name: ['Matriz de riesgos', 'Investigación con matriz de riesgos', 'Seguimiento de matriz de riesgos'][i],
    active: true,
  }));
  const departments = [{ id: 'a', name: 'Tecnología', active: true }];
  const cases = [
    'Continuidad operativa de servicios digitales',
    'Seguridad de la información',
    'Evaluación del inventario de activos',
    'Gestión de proveedores',
    'Plan de recuperación ante desastres',
    'Accesos al centro de datos',
    'Respaldo de información',
    'Gestión de riesgos de infraestructura',
    'Control de accesos remotos',
  ].map((topic, i) => ({
    id: String(i),
    person: String(i < 3 ? 2 : 2 + (i % 4)),
    topic,
    number: 'C-' + (150 - i),
    assigned: '2025-11-01',
    due: '2026-12-' + (27 + (i % 5)),
    closed: i === 8,
    closedAt: i === 8 ? '2026-12-10' : '',
    responseOffice: i === 8 ? 'OF-8' : '',
    matrix: 'MRT-' + (20 + i) + '-2026',
    followupNumber: 'SEG-' + (80 + i) + '-2026',
    type: types[i % 3].mode,
    department: 'a',
  }));
  const workspace = { people, types, departments, cases, researchers: [] };
  await db.exec(`insert into auth.users values ('${admin}'),('${analyst}');
insert into risk_access values ('${admin}','${admin}','admin',null),('${analyst}','${admin}','risk','2');
insert into risk_workspace(owner_id,payload) values ('${admin}','${JSON.stringify(workspace)}');
set role authenticated;`);
  const seen = [];
  const store = new Map();
  let failClean = false;
  let page;
  const calls = [];
  const MiB = 1024 * 1024;
  const tus = { offset: 0, retried: false, methods: [] };
  async function as(user) {
    await q("select set_config('test.uid',$1,false)", [user]);
    if (page) await page.close();
    page = await browser.newPage({
      serviceWorkers: 'block',
      locale: 'es-GT',
      viewport: { width: 1440, height: 920 },
    });
    page.on('pageerror', (err) => {
      seen.push(err);
      console.error(err);
    });
    page.setDefaultTimeout(12000);
    await page.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
    await page.exposeFunction('call', async (name, p) => {
      calls.push(name);
      try {
        if (name === 'membership') return { data: (await q('select * from public.risk_access'))[0] };
        if (name === 'workspace') return { data: (await q('select * from public.risk_workspace'))[0] };
        if (name === 'risk_global_dashboard') return { data: { departments: [] } };
        if (name === 'upload') {
          const { path, data, size, mime } = p;
          await q("insert into storage.objects values ('risk-reviews',$1,$2)", [
            path,
            JSON.stringify({ size, mimetype: mime }),
          ]);
          store.set(path, data);
          return { data: { path } };
        }
        if (name === 'download') {
          assert.equal((await q('select name from storage.objects where name=$1', [p])).length, 1);
          return store.get(p);
        }
        if (name === 'remove') {
          if (failClean) return { error: 'offline' };
          const result = await q('delete from storage.objects where name=any($1::text[]) returning name', [p]);
          for (let row of result) store.delete(row.name);
          return { data: result };
        }
        if (name === 'risk_doc_action')
          return {
            data: (
              await q('select risk_doc_action($1,$2,$3,$4) as r', [
                p.p_id,
                p.p_token,
                p.p_action,
                JSON.stringify(p.p_input),
              ])
            )[0].r,
          };
        assert(['risk_my_cases', 'risk_doc_cleanup', 'risk_doc_inbox'].includes(name));
        return { data: (await q('select ' + name + '() as r'))[0].r };
      } catch (err) {
        console.error(name, err.message, err.where);
        return { error: { message: err.message, code: err.code } };
      }
    });
    await page.route('**/*', async (r) => {
      const url = new URL(r.request().url());
      if (url.hostname === 'cdn.jsdelivr.net')
        return r.fulfill({
          contentType: 'application/javascript',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: `
 export function createClient(){return {
 auth:{async getSession(){return {data:{session:{access_token:'test-only'}}}},onAuthStateChange(f){f('INITIAL_SESSION',{user:{id:'${user}',email:'${user === admin ? 'admin' : 'analista'}@example.com'}})}},
 from(name){return {select(){return this},eq(){return this},maybeSingle(){return call(name==='risk_access'?'membership':'workspace')}}},
 rpc:call,
 storage:{from(name){return {
 async upload(path,file,opt){return call('upload',{path,size:file.size,mime:file.type,data:Array.from(new Uint8Array(await file.arrayBuffer()))})},
 async download(path){return {data:new Blob([new Uint8Array(await call('download',path))])}},
 remove(paths){return call('remove',paths)}
 }}}
 }}`,
        });
      if (url.hostname === 'example.storage.supabase.co') {
        const request = r.request(),
          method = request.method(),
          headers = request.headers();
        const location = 'https://example.storage.supabase.co/storage/v1/upload/resumable/demo';
        const reply = (status) =>
          r.fulfill({
            status,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-expose-headers': 'Location,Upload-Offset,Upload-Length,Tus-Resumable',
              'tus-resumable': '1.0.0',
              location,
              'upload-offset': String(tus.offset),
              'upload-length': String(tus.size),
            },
          });
        assert.equal(headers.authorization, 'Bearer test-only');
        tus.methods.push(method);
        if (method === 'POST') {
          assert.equal(url.pathname, '/storage/v1/upload/resumable');
          tus.size = Number(headers['upload-length']);
          tus.meta = Object.fromEntries(
            headers['upload-metadata'].split(',').map((pair) => {
              const [key, value] = pair.trim().split(' ');
              return [key, Buffer.from(value, 'base64').toString()];
            }),
          );
          assert.equal(tus.meta.bucketName, 'risk-reviews');
        } else {
          assert.equal(url.href, location);
          if (method === 'HEAD') return reply(200);
          assert.equal(Number(headers['upload-offset']), tus.offset);
          if (!tus.retried) {
            tus.retried = true;
            return reply(503);
          }
        }
        const bytes = request.postDataBuffer().length;
        assert.equal(bytes, Math.min(6 * MiB, tus.size - tus.offset));
        tus.offset += bytes;
        if (tus.offset === tus.size) {
          const { objectName, contentType } = tus.meta;
          await q("insert into storage.objects values ('risk-reviews',$1,$2)", [
            objectName,
            JSON.stringify({ size: tus.size, mimetype: contentType }),
          ]);
          store.set(objectName, 'large');
        }
        return reply(method === 'POST' ? 201 : 204);
      }
      if (url.hostname !== 'app.test') return r.abort();
      if (url.pathname === '/supabase-config.js')
        return r.fulfill({
          contentType: 'application/javascript',
          body: 'export const projectUrl="https://example.supabase.co", publishableKey="test";',
        });
      return r.fulfill({ path: resolve('.' + url.pathname) });
    });
    await page.goto('https://app.test/index.html');
    if (user === admin) await click('[data-view=inbox]');
    await page.waitForSelector('.inbox-card');
  }
  const click = (sel) => page.click(sel);
  const capture = async (name) => {
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({ path: resolve(process.env.SCREENSHOT_DIR, name + '.png') });
  };
  const openCase = async (id) => {
    await click('[data-review-id="' + id + '"]');
    await page.waitForSelector('#doc-form');
  };
  const doc = (name) => ({
    name: name + '.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(
      zipSync({
        '[Content_Types].xml': strToU8(
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        ),
        '_rels/.rels': strToU8(
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        ),
        'word/document.xml': strToU8(
          '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' +
            name +
            '</w:t></w:r></w:p></w:body></w:document>',
        ),
      }),
    ),
  });
  const submit = async () => {
    await page.evaluate(() => (document.querySelector('#notice').textContent = ''));
    await click('#doc-form [type=submit]');
    await page.waitForSelector('dialog', { state: 'hidden' });
    await page.waitForFunction(() => document.querySelector('#notice').textContent !== '');
    await page.waitForSelector('dialog[open]', { state: 'detached' });
  };
  const upload = (...names) => page.setInputFiles('input[type=file]', names.map(doc));
  await as(analyst);
  assert.equal(calls.length, 4);
  await click('nav [data-view=inbox]');
  assert.equal(calls.length, 4);
  await capture('analyst');
  await openCase(0);
  await page.setInputFiles('input[type=file]', { ...doc('no'), buffer: Buffer.from('not a DOCX') });
  await click('#doc-form [type=submit]');
  await page.waitForSelector('.doc-dialog .error:not(:empty)');
  await click('[data-remove-file]');
  await upload('x'.repeat(251));
  assert.match(await page.innerText('#doc-rejected'), /256 caracteres.*255/);
  assert.equal(await page.locator('[data-remove-file]').count(), 0);
  await upload('Matriz de riesgos', 'Anexo de controles');
  await page.fill('[name=message]', 'Adjunto la matriz y el anexo con los controles revisados.');
  await capture('prepare');
  await submit();
  const longName = 'Anexo_interinstitucional_'.padEnd(250, 'Controles_operativos_2026_');
  for (let id of [1, 2, 4]) {
    await openCase(id);
    if (id === 4) {
      // Generate exact-size files in Chromium to avoid transferring a large fixture over Playwright.
      const select = async (extra) =>
        page.evaluate(
          async ({ size, extra }) => {
            const { zipSync, strToU8 } = await import('./fflate.js');
            const build = (n) =>
              zipSync(
                {
                  '[Content_Types].xml': strToU8('wordprocessingml.document.main+xml'),
                  'word/document.xml': strToU8('<w:document/>'),
                  'word/media/example.bin': new Uint8Array(n),
                },
                { level: 0 },
              );
            const input = document.querySelector('input[type=file]');
            const data = new DataTransfer();
            data.items.add(new File([build(size + extra - build(0).length)], 'Informe.docx'));
            input.files = data.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          },
          { size: 25 * MiB, extra },
        );
      await select(1);
      assert.match(await page.innerText('#doc-rejected'), /25 MB/);
      await select(0);
      assert.equal(await page.innerText('#doc-rejected'), '');
    } else await upload(id === 1 ? longName : 'Informe');
    await submit();
  }
  assert.equal(store.size, 5);
  assert.equal(tus.offset, 25 * MiB);
  assert.deepEqual(tus.methods, ['POST', 'PATCH', 'HEAD', 'PATCH', 'PATCH', 'PATCH', 'PATCH']);
  calls.length = 0;
  await as(admin);
  assert.equal(calls.length, 3);
  await capture('admin');
  await page.fill('#inbox-search', 'interinstitucional');
  assert.equal(await page.locator('button.inbox-row').count(), 1);
  await openCase(1);
  assert.equal(await page.innerText('.doc-file bdi'), longName + '.docx');
  const originalSize = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 720 });
  for (const selector of ['dialog', '.doc-info bdi']) {
    assert.ok(await page.locator(selector).evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  await page.setViewportSize(originalSize);
  const longDownload = page.waitForEvent('download');
  await click('[data-doc-download="0"]');
  assert.equal((await longDownload).suggestedFilename(), longName + '.docx');
  await click('.doc-close');
  await page.fill('#inbox-search', 'informacion');
  assert.equal(await page.locator('button.inbox-row').count(), 1);
  await page.fill('#inbox-search', '');
  await page.selectOption('#inbox-kind', { label: 'Seguimiento' });
  assert.equal(await page.locator('button.inbox-row').count(), 1);
  await page.selectOption('#inbox-kind', '');
  await openCase(0);
  await capture('review');
  const download = page.waitForEvent('download');
  await click('[data-doc-download="0"]');
  assert.equal((await download).suggestedFilename(), 'Matriz de riesgos.docx');
  await upload('Matriz con comentarios', 'Anexo de controles');
  await page.fill(
    '[name=message]',
    'Ajusta la valoración del riesgo en la sección 3. Dejé comentarios en la matriz.',
  );
  await submit();
  assert.equal(store.size, 5);
  await as(analyst);
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('analyst-mobile');
  await openCase(0);
  await capture('changes-mobile');
  await upload('Matriz final', 'Anexo final');
  await click('#doc-form summary');
  await page.fill('[name=office]', 'ST/DIPT/DRIGCT No. 321');
  await page.fill('[name=date]', '2026-12-23');
  await submit();
  await as(admin);
  assert.equal(store.size, 5);
  await openCase(0);
  await click('[value=close]');
  await capture('close');
  assert.equal(await page.inputValue('[name=date]'), '2026-12-23');
  failClean = true;
  page.once('dialog', (dialog) => dialog.accept());
  await submit();
  await page.waitForSelector('.inbox-warning');
  failClean = false;
  await click('.inbox-header [data-reload]');
  await page.waitForSelector('.inbox-warning', { state: 'hidden' });
  assert.equal(store.size, 3);
  assert.equal((await q('select payload from risk_workspace'))[0].payload.cases[0].closed, true);
  await openCase(2);
  page.once('dialog', (d) => d.accept());
  await click('.doc-discard');
  await page.waitForSelector('[data-review-id="2"]', { state: 'detached' });
  assert.equal(store.size, 2);
  for (let width of [320, 390, 650, 768, 810, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.equal(extra, 0, 'Ancho ' + width);
    if (width === 390) await capture('admin-mobile');
  }
  await click('[data-view=cases]');
  await capture('cases');
  await click('[data-view=dashboard]');
  await capture('dashboard');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('[data-more]');
  await click('dialog [data-view=reports]');
  await page.waitForSelector('#report-preview');
  // Las búsquedas también encuentran casos fuera de la primera página.
  const many = Array.from({ length: 55 }, (_, i) => ({
    ...cases[1],
    id: 'p' + i,
    topic: 'Prueba de página ' + i,
    person: '2',
    due: '2027-12-01',
  }));
  await q('update risk_workspace set payload=$1, revision=revision+1', [
    JSON.stringify({ ...workspace, cases: [...many] }),
  ]);
  await as(analyst);
  await page.setViewportSize({ width: 320, height: 700 });
  assert.equal(await page.locator('button.inbox-row').count(), 50);
  assert.equal(await page.locator('[data-inbox-tab=draft] strong').innerText(), '55');
  await click('[data-inbox-page="1"]');
  assert.equal(await page.locator('button.inbox-row').count(), 5);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await click('[data-inbox-page="-1"]');
  await page.fill('#inbox-search', 'pagina 54');
  assert.equal(await page.locator('button.inbox-row').count(), 1);
  assert.equal(await page.locator('button.inbox-row').getAttribute('data-review-id'), 'p54');
  assert.equal(seen.length, 0);
});
