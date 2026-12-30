const paths = {
  email: 'M3 5h18v14H3z M3 6l9 7 9-7',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 15v2',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hide: 'M3 3l18 18 M6 6q-3 2-4 6 4 7 10 7 3 0 5-2 M10 5q7-1 12 7l-2 3 M10 10a3 3 0 0 0 4 4',
  check: 'M5 12l4 4L19 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6 6-6-6 6-6',
};
const glyph = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
const link = (key, title) => `<button type="button" class="auth-link" data-auth="${key}">${title}</button>`;
const submit = (text) =>
  `<button class="action primary auth-submit" type="submit">${text}${glyph('arrow')}</button>`;
const errorBox = '<div class="auth-error" role="alert"></div>';
const password = (label, name, fresh) => `
  <div><label for="auth-${name}">${label}</label>
    <div class="auth-input">${glyph('lock')}<input id="auth-${name}" type="password" name="${name}" required autocomplete="${fresh ? 'new' : 'current'}-password" placeholder="${fresh ? 'Escribe la contraseña' : 'Tu contraseña'}">
    <button type="button" data-reveal aria-label="Mostrar ${label.toLowerCase()}" aria-pressed="false">${glyph('eye')}</button></div></div>`;
const rules = [
  ['10 caracteres como mínimo', (s) => [...s].length >= 10],
  ['Una letra y un número', (s) => /\p{L}/u.test(s) && /\d/.test(s)],
  ['Las contraseñas coinciden', (s, c) => s !== '' && s === c],
];
const titles = {
  login: ['Iniciar sesión', 'Accede a tu espacio de trabajo.', 'Entrar'],
  register: [
    'Crear cuenta',
    'Verifica tu correo. El administrador vinculará tu cuenta al equipo.',
    'Crear cuenta',
  ],
  forgot: ['Recuperar contraseña', 'Te enviaremos un enlace para elegir una nueva contraseña.', 'Enviar enlace'],
  resend: ['Verificar correo', 'Solicita otro enlace para confirmar tu registro.', 'Reenviar enlace'],
  reset: ['Nueva contraseña', 'Elige una contraseña para acceder a tu cuenta.', 'Guardar contraseña'],
};
export function createAccess({ main, shell, sessionBar, icon, escape: e, getClient, activate }) {
  let email = '',
    resetting = false,
    saved = false;
  const callback = new URLSearchParams(location.hash.slice(1));
  const expired = callback.has('error') || new URLSearchParams(location.search).has('error_code');
  let callbackType = callback.get('type');
  const redirectTo = new URL('./', location.href).href;
  function panel(title, intro, body = '', tabs = '') {
    shell.hidden = sessionBar.hidden = true;
    main.classList.add('gated');
    main.innerHTML = `<section class="auth-shell">
    <div class="auth-brand">
      <div class="auth-logo"><span>${icon('logo')}</span><div>Gestión de Riesgos<small>Control de casos</small></div></div>
      <div class="auth-art" aria-hidden="true"></div>
      <div class="auth-caption"><strong>Todo el ciclo de un caso,<br>en un solo lugar.</strong><p>Asignación, revisión y seguimiento de matrices.</p></div>
    </div>
    <div class="auth-pane"><div class="auth-content">${tabs}
    <h1 tabindex="-1">${e(title)}</h1><p>${e(intro)}</p>${body}
    </div></div></section>`;
    main.querySelector('h1').focus({ preventScroll: true });
  }
  function show(page = 'login', message = '') {
    const [title, intro, action] = titles[page];
    const fresh = page === 'register' || page === 'reset';
    const tabs =
      page === 'register' || page === 'login'
        ? `<div class="auth-tabs" role="group" aria-label="Acceso">${['login', 'register'].map((key) => `<button type="button" data-auth="${key}" aria-pressed="${page === key}">${titles[key][0]}</button>`).join('')}</div>`
        : '';
    panel(
      title,
      intro,
      `
    ${message ? `<p class="auth-message" role="status">${e(message)}</p>` : ''}
    <form id="${page}-form" data-access="${page}">
     ${page !== 'reset' ? `<div><label for="auth-email">Correo electrónico</label><div class="auth-input">${glyph('email')}<input id="auth-email" name="email" type="email" maxlength="254" inputmode="email" autocomplete="username" required autocapitalize="none" spellcheck="false" placeholder="nombre@ejemplo.com" value="${e(email)}"></div></div>` : ''}
     ${page === 'login' || fresh ? password(page === 'reset' ? 'Nueva contraseña' : 'Contraseña', 'password', fresh) : ''}
     ${fresh ? password('Confirmar contraseña', 'confirm', true) + `<ul class="auth-rules" aria-live="polite">${rules.map(([text]) => `<li>${glyph('check')}${text}</li>`).join('')}</ul>` : ''}
     ${page === 'login' ? `<div class="auth-forgot">${link('forgot', '¿Olvidaste tu contraseña?')}</div>` : ''}
     ${errorBox}${submit(action)}
    </form>
    <div class="auth-bottom">${page === 'reset' ? (changing ? '<button type="button" class="auth-link" data-return>Volver a mi cuenta</button>' : '<button type="button" class="auth-link" data-logout>Cancelar y cerrar sesión</button>') : tabs ? (page === 'login' ? `¿Primera vez? ${link('register', 'Crear cuenta')}` : link('resend', 'Ya me registré y necesito otro enlace')) : link('login', glyph('back') + 'Volver a iniciar sesión')}</div>`,
      tabs,
    );
  }
  function sent(recovery) {
    panel(
      'Revisa tu correo',
      recovery
        ? 'Si tienes una cuenta, recibirás un enlace para cambiar tu contraseña.'
        : 'Si el registro requiere confirmación, recibirás un enlace para verificar tu cuenta.',
      `<div class="auth-message" role="status">${glyph('email')}<strong>${e(email)}</strong></div><p>Revisa también el correo no deseado. Usa solo el enlace más reciente.</p>
   <div class="auth-bottom">${link('login', 'Volver a iniciar sesión')} ${link(recovery ? 'forgot' : 'resend', 'Solicitar otro enlace')}</div>`,
    );
  }
  let changing = false;
  function changePassword(user) {
    if (!user || resetting) return;
    activate(null);
    resetting = true;
    changing = true;
    email = user.email || '';
    show('reset', email);
  }
  function pending(user) {
    panel(
      'Cuenta por vincular',
      'Tu correo está verificado. Comparte esta dirección con el administrador para que te asigne un perfil.',
      `<div class="auth-message">${glyph('check')}<strong>${e(user.email)}</strong></div>
   <button type="button" class="auth-link" data-password>Definir contraseña</button>
   <div class="buttons gate-actions"><button type="button" class="action" data-logout>Cerrar sesión</button><button type="button" class="action primary" data-reload>Comprobar acceso</button></div>`,
    );
  }
  main.addEventListener('click', (ev) => {
    const b = ev.target.closest('.auth-shell button');
    if (!b) return;
    if ('return' in b.dataset && changing) {
      b.disabled = true;
      getClient()
        .auth.getSession()
        .then(({ data }) => {
          if (!b.isConnected) return;
          resetting = changing = false;
          activate(data?.session);
        })
        .catch(() => {
          b.disabled = false;
        });
      return;
    }
    if (b.dataset.auth) {
      const field = main.querySelector('#auth-email');
      if (field) email = field.value.trim();
      if (b.getAttribute('aria-pressed') !== 'true') show(b.dataset.auth);
    }
    if ('reveal' in b.dataset) {
      const field = b.previousElementSibling,
        reveal = field.type === 'password';
      field.type = reveal ? 'text' : 'password';
      b.setAttribute('aria-pressed', String(reveal));
      b.setAttribute('aria-label', (reveal ? 'Ocultar ' : 'Mostrar ') + field.labels[0].textContent.toLowerCase());
      b.innerHTML = glyph(reveal ? 'hide' : 'eye');
    }
  });
  function check(form) {
    const { password, confirm } = form.elements;
    if (!confirm) return;
    const [long, mixed, same] = rules.map(([, test], i) => {
      const ok = test(password.value, confirm.value);
      const li = form.querySelectorAll('li')[i];
      li.classList.toggle('met', ok);
      li.setAttribute('aria-label', (ok ? 'Cumple. ' : 'Falta. ') + rules[i][0]);
      return ok;
    });
    password.setCustomValidity(long && mixed ? '' : 'Usa al menos 10 caracteres con una letra y un número.');
    confirm.setCustomValidity(same ? '' : 'Las contraseñas deben coincidir.');
  }
  main.addEventListener('input', (ev) => {
    const form = ev.target.closest('form[data-access]');
    if (form) {
      check(form);
      form.querySelector('.auth-error').textContent = '';
    }
  });
  main.addEventListener('submit', async (ev) => {
    const form = ev.target;
    if (!form.matches('form[data-access]')) return;
    ev.preventDefault();
    const page = form.dataset.access,
      btn = form.querySelector('[type=submit]'),
      err = form.querySelector('.auth-error');
    if (btn.disabled) return;
    check(form);
    if (!form.reportValidity()) return;
    const fields = new FormData(form),
      password = fields.get('password'),
      auth = getClient().auth;
    if (page !== 'reset') email = fields.get('email').trim();
    const controls = main.querySelectorAll('.auth-shell button,.auth-shell input');
    controls.forEach((c) => (c.disabled = true));
    const label = btn.innerHTML;
    btn.textContent = 'Un momento…';
    err.textContent = '';
    try {
      const { data, error } = await {
        login: () => auth.signInWithPassword({ email, password }),
        register: () => auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }),
        resend: () => auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } }),
        forgot: () => auth.resetPasswordForEmail(email, { redirectTo }),
        reset: () => auth.updateUser({ password }),
      }[page]();
      if (!form.isConnected) return;
      if (error) throw error;
      if (page === 'reset') {
        saved = true;
        const result = await auth.signOut({ scope: 'local' });
        if (result.error)
          panel(
            'Contraseña guardada',
            'Cierra la sesión antes de iniciar con tu nueva contraseña.',
            '<button class="action" data-logout>Cerrar sesión</button>',
          );
      } else if (data?.session) activate(data.session);
      else sent(page === 'forgot');
    } catch (error) {
      if (!form.isConnected) return;
      const code = error.code;
      if (code === 'email_not_confirmed') {
        err.innerHTML = 'Confirma tu correo para entrar. ' + link('resend', 'Reenviar verificación');
      } else if (error.status === 429)
        err.textContent = 'Se alcanzó el límite de solicitudes. Espera antes de volver a intentarlo.';
      else if (code === 'weak_password' || code === 'same_password')
        err.textContent = 'Elige otra contraseña más segura y distinta de la anterior.';
      else if (code === 'signup_disabled')
        err.textContent = 'El registro está deshabilitado. Contacta al administrador.';
      else if (page === 'login' && error.status && error.status < 500)
        err.textContent = 'Revisa tu correo y contraseña e intenta de nuevo.';
      else if (page === 'reset')
        err.textContent = 'No se pudo guardar. Si el enlace venció, cierra la sesión y solicita uno nuevo.';
      else if (['user_already_exists', 'email_exists'].includes(code)) sent(false);
      else
        err.textContent =
          'No se pudo completar la solicitud. Revisa tu conexión o consulta al administrador si el problema continúa.';
    } finally {
      controls.forEach((c) => (c.disabled = false));
      btn.innerHTML = label;
    }
  });
  let first = true;
  function login() {
    changing = false;
    resetting = false;
    email = '';
    show(
      'login',
      saved
        ? 'Contraseña guardada. Inicia sesión con tu nueva contraseña.'
        : first && expired
          ? 'El enlace ha vencido o ya fue utilizado. Solicita uno nuevo.'
          : '',
    );
    saved = false;
    first = false;
  }
  function sessionEvent(event, session) {
    if (
      event === 'INITIAL_SESSION' &&
      session &&
      !callbackType &&
      new URLSearchParams(location.search).get('cuenta') === 'clave'
    ) {
      history.replaceState(null, '', location.pathname);
      changePassword(session.user);
      return true;
    }
    const reset =
      event === 'PASSWORD_RECOVERY' || (session && ['recovery', 'invite', 'magiclink'].includes(callbackType));
    if (event === 'SIGNED_OUT') resetting = false;
    if (reset && session) {
      callbackType = null;
      activate(null);
      resetting = true;
      email = session.user.email || '';
      show('reset');
      return true;
    }
    return resetting;
  }
  return { panel, login, pending, sessionEvent, changePassword };
}
