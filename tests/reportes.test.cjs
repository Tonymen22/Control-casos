// Con Playwright y Chromium instalados, ejecutar con node --test tests/reportes.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const workspace = {
  people: [{id:'a',name:'Analista A'}, {id:'b',name:'Analista B'}],
  departments: [{id:'d',name:'Dependencia'}],
  researchers: [],
  types: [{id:'matrix',name:'Matriz',mode:'matrix'}],
  cases: [
    {id:'1', assigned:'2026-11-03', closed:true, closedAt:'2026-11-20', notes:'Nota de cierre'},
    {id:'2', assigned:'2026-10-08', closed:true, closedAt:'2026-11-01', person:'b'},
    {id:'3', assigned:'2026-11-30', closed:true, closedAt:'2026-12-02', responseOffice:'Respuesta posterior'},
    {id:'4', assigned:'2026-10-01', closed:false, due:'2026-11-29'},
    {id:'5', assigned:'2026-11-01', closed:false, due:'2026-11-30'},
    {id:'6', assigned:'2026-11-04', closed:true, closedAt:''}
  ].map(row => ({type:'matrix', department:'d', person:'a', topic:'Caso ' + row.id, number:row.id, ...row}))
};

// Intercept all requests, including the Supabase client. No real accounts or network needed.
async function mockApp(route) {
  const url = new URL(route.request().url());
  if (url.hostname === 'cdn.jsdelivr.net') {
    return route.fulfill({contentType:'application/javascript', headers:{'Access-Control-Allow-Origin':'*'},
      body:`export function createClient() {
        return {
          auth:{onAuthStateChange(fn){fn('INITIAL_SESSION',{user:{id:'test'}})}},
          from(table) {
            const data = table === 'risk_access' ? {role:'admin'} : {revision:1,payload:${JSON.stringify(workspace)}};
            return {select(){return this}, eq(){return this}, maybeSingle(){return {data}}};
          },
          rpc(){return {data:{minutes:[]}}}
        };
      }`});
  }
  if (url.hostname !== 'app.test') return route.abort();
  if (url.pathname === '/supabase-config.js') return route.fulfill({contentType:'application/javascript',
    body:'export const projectUrl="https://example.test", publishableKey="test";'});
  return route.fulfill({path:path.join(__dirname, '..', url.pathname)});
}

test('El detalle respeta las fechas de corte, el alcance y la selección de impresión', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({serviceWorkers:'block', locale:'es-GT'});
  await page.route('**/*', mockApp);
  await page.clock.setFixedTime(new Date('2026-12-15T15:00:00Z'));
  await page.goto('https://app.test/index.html');
  await page.click('nav [data-view=reports]');
  await page.fill('[name=month]', '2026-11');
  const ids = async () => (await page.locator('.report-topic b').allTextContents()).sort().join('');
  const filter = async (key, expected) => {
    const button = page.locator(`[data-detail-filter="${key}"]`);
    await button.click();
    assert.equal(await button.locator('span').textContent(), String(expected.length));
    assert.equal(await ids(), expected);
  };
  await filter('all','123456');
  await filter('assigned','1356');
  await filter('assignedOnly','35');
  assert.doesNotMatch(await page.locator('.report-details').textContent(), /Respuesta posterior/);
  await filter('pending','345');
  await filter('overdue','4');
  await filter('closed','12');
  assert.deepEqual(await page.locator('.report-stats dd').allTextContents(), ['4','2','3','1']);
  await page.check('[name=notes]');
  await page.click('[data-report-panel=analysis]');
  assert.equal(await page.isVisible('[data-panel=detail]'), false);
  await page.evaluate(() => { window.print = () => { window.printed = true; }; });
  await page.click('[value=pdf]');
  assert.equal(await page.evaluate(() => window.printed), true);
  await page.emulateMedia({media:'print'});
  assert.equal(await page.isVisible('.report-notes'), true);
  assert.equal(await page.isVisible('[data-panel=analysis]'), true);
  assert.equal(await page.isVisible('.detail-options'), false);
  assert.equal(await ids(), '12');
  await page.emulateMedia({media:'screen'});
  await page.click('[data-report-panel=detail]');
  await page.selectOption('[name=person]', 'b');
  assert.equal(await ids(), '2');
  await filter('assignedOnly','');
  assert.equal(await page.isVisible('.report-details .empty'), true);
  await page.click('[data-reset-report]');
  await page.selectOption('[name=mode]', 'historical');
  await filter('closed','1236');
  await page.selectOption('[name=mode]', 'open');
  assert.equal(await ids(), '45');
  await page.selectOption('[name=mode]', 'deliveries');
  await page.waitForSelector('.delivery-table');
  assert.equal(await page.isVisible('.report-details h3'), true);
  assert.equal(await page.isEnabled('[value=excel]'), true);
});
