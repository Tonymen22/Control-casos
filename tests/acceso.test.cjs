const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve, join } = require('node:path');
const { chromium } = require('playwright');
test('Acceso, registro, verificación, recuperación y bloqueo de cuentas sin perfil', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1440, height: 920 }, serviceWorkers: 'block' });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (route) => {
    const u = new URL(route.request().url());
    const js = (body) =>
      route.fulfill({
        body,
        contentType: 'application/javascript',
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    if (u.hostname === 'cdn.jsdelivr.net')
      return js(`export function createClient(){
     const session={user:{id:'test',email:'persona@example.com'}};
     const log=window.calls=[];
     function record(name,arg){log.push([name,arg]);return {data:{},error:null}}
     let on;
     return {
      auth:{
       onAuthStateChange(fn){on=fn; const recovering=location.hash.includes('recovery');fn('INITIAL_SESSION',recovering?session:null);if(recovering)fn('PASSWORD_RECOVERY',session)},
       async getSession(){return {data:{session}}},
       signInWithPassword(x){record('login',x);return x.email.startsWith('nuevo')?{error:{code:'email_not_confirmed',status:400}}:{data:{session}}},
       signUp(x){return record('signup',x)},resend(x){return record('resend',x)},
       resetPasswordForEmail(e,o){return record('forgot',{e,o})},
       updateUser(x){return record('update',x)},async signOut(){on('SIGNED_OUT',null);return record('out')}
      },
      rpc(name,x){return record(name,x)},
      from(s){record(s);return {select(){return this},eq(){return this},maybeSingle(){
        return {data:window.profile && s==='risk_access'?{role:'admin'}:null}
      }}}
     }
   }`);
    if (u.hostname !== 'app.test') return route.abort();
    if (u.pathname === '/supabase-config.js')
      return js('export const projectUrl="https://example.test",publishableKey="test"');
    return route.fulfill({ path: resolve('.' + u.pathname) });
  });
  const shot = async (name) => {
    if (process.env.AUTH_SHOTS)
      await p.screenshot({ path: join(process.env.AUTH_SHOTS, name + '.png'), fullPage: true });
  };
  const submit = () => p.click('form [type=submit]');
  const page = 'https://app.test/index.html';
  const stamp = async (name) => {
    await p.waitForSelector('form[data-access]');
    await p.evaluate(() => document.fonts.ready);
    await shot(name);
    for (const width of [820, 720, 390, 320]) {
      await p.setViewportSize({ width, height: 800 });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      if (width === 390) await shot(name + '-movil');
    }
    await p.setViewportSize({ width: 1440, height: 920 });
  };
  await p.goto(page);
  await stamp('inicio');
  await p.click('[data-auth=register]');
  await stamp('registro');
  await p.fill('[name=email]', 'nuevo@example.com');
  await p.fill('[name=password]', 'Ejemplo12345');
  await p.click('[data-reveal]');
  assert.equal(await p.locator('[name=password]').getAttribute('type'), 'text');
  await p.fill('[name=confirm]', 'Diferente');
  await submit();
  assert.equal((await p.evaluate(() => window.calls)).length, 0);
  await p.fill('[name=confirm]', 'Ejemplo12345');
  await submit();
  await p.waitForSelector('.auth-message');
  assert.deepEqual(await p.evaluate(() => window.calls[0][1].options), { emailRedirectTo: 'https://app.test/' });
  await p.click('[data-auth=login]');
  await p.fill('[name=password]', 'Ejemplo12345');
  await submit();
  await p.click('[data-auth=resend]');
  await submit();
  assert.equal(await p.evaluate(() => window.calls.at(-1)[0]), 'resend');
  await p.click('[data-auth=login]');
  await p.click('[data-auth=forgot]');
  await submit();
  assert.equal(await p.evaluate(() => window.calls.at(-1)[1].o.redirectTo), 'https://app.test/');
  await p.goto(page + '?prueba=1#type=recovery');
  await p.waitForSelector('#reset-form');
  assert.equal(await p.evaluate(() => window.calls.length), 0);
  await p.fill('[name=password]', 'OtroEjemplo12345');
  await p.fill('[name=confirm]', 'OtroEjemplo12345');
  await submit();
  await p.waitForSelector('#login-form');
  assert.deepEqual(await p.evaluate(() => window.calls.map((c) => c[0])), ['update', 'out']);
  await p.fill('[name=email]', 'persona@example.com');
  await p.fill('[name=password]', 'OtroEjemplo12345');
  await submit();
  await p.waitForSelector('.auth-shell [data-reload]');
  assert.equal(await p.locator('aside').isVisible(), false);
  assert.equal(await p.evaluate(() => window.calls.at(-1)[0]), 'risk_access');
  await p.click('.auth-shell [data-password]');
  await p.waitForSelector('#reset-form');
  await p.click('[data-return]');
  await p.waitForSelector('.auth-shell [data-reload]');
  await p.evaluate(() => {
    window.profile = true;
  });
  await p.click('.auth-shell [data-reload]');
  await p.click('nav [data-view=people]');
  await p.click('[data-link-analyst]');
  await p.fill('dialog input[name=email]', 'equipo@example.com');
  await p.selectOption('dialog [name=profile]', 'people:1');
  p.once('dialog', (d) => d.accept());
  await p.click('dialog button[type=submit]');
  await p.waitForSelector('dialog', { state: 'hidden' });
  assert.deepEqual(await p.evaluate(() => window.calls.at(-1)), [
    'risk_link_analyst',
    { p_email: 'equipo@example.com', p_role: 'risk', p_catalog: '1' },
  ]);
  await p.click('#session [data-password]');
  await p.waitForSelector('#reset-form');
  await p.click('[data-return]');
  await p.waitForSelector('nav [data-view=people]');
  assert.deepEqual(errors, []);
});
