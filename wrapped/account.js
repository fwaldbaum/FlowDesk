/* Accounts: email, 6-digit code and session. Fires "account" on window whenever the session changes. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const dialog = $('auth'), STEPS = ['step-email', 'step-code', 'step-name', 'step-account'];
  const account = { ready: false, user: null, recaps: [], require, save, recap };
  let email = '', waiting = null, wait = 0, timer = 0, deleting = false;

  async function api(route, body) {
    let response;
    try {
      response = await fetch(`api/${route}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    } catch {
      throw new Error('No hay conexión. Revisa tu internet y prueba de nuevo.');
    }
    const data = await response.json().catch(() => ({ error: 'El servidor no respondió bien. Prueba de nuevo.' }));
    if (response.status === 401) update({ user: null, recaps: [] });
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  function update(session) {
    account.user = session.user;
    account.recaps = session.recaps;
    root.dispatchEvent(new Event('account'));
  }

  function step(id) {
    for (const s of STEPS) $(s).hidden = s !== id;
    dialog.setAttribute('aria-label', $(id).querySelector('h2').textContent);
    dialog.removeAttribute('aria-labelledby');
    show($(id), '');
    if (!dialog.open) dialog.showModal();
    const field = $(id).querySelector('input');
    if (field) { field.focus(); field.select(); }
  }
  function show(form, message) {
    const box = form.querySelector('.error');
    box.textContent = message;
    box.hidden = !message;
    const field = form.querySelector('input');
    if (field) field.setAttribute('aria-invalid', String(Boolean(message)));
  }
  async function busy(form, work) {
    const button = form.querySelector('.go');
    if (button.disabled) return;
    button.disabled = true;
    form.classList.add('busy');
    show(form, '');
    try { await work(); } catch (error) { show(form, error.message); } finally { button.disabled = false; form.classList.remove('busy'); }
  }
  function countdown() {
    wait = 40;
    clearInterval(timer);
    const tick = () => {
      $('resend').disabled = wait > 0;
      $('resend').textContent = wait > 0 ? `Enviar otro en ${wait} s` : 'Enviar otro código';
      if (wait-- <= 0) clearInterval(timer);
    };
    tick();
    timer = setInterval(tick, 1000);
  }
  function finish() {
    const done = waiting;
    waiting = null;
    dialog.close();
    if (done) done(true);
  }

  // Resolves true once there is a session, or false if the person closes the dialog.
  function require(reason) {
    if (account.user || !account.ready) return Promise.resolve(true);
    $('email-lead').textContent = reason || 'Te enviamos un código de 6 números. Si no tienes cuenta, se crea sola: sin contraseñas.';
    step('step-email');
    return new Promise((resolve) => { waiting = resolve; });
  }
  async function save(stats) { update(await api('recap', { stats })); }
  async function recap(year) { return (await api(`recap?year=${year}`)).stats; }

  $('step-email').addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.currentTarget, async () => {
      email = $('email').value.trim();
      await api('code', { email });
      $('sent-to').textContent = email;
      $('code').value = '';
      step('step-code');
      countdown();
    });
  });
  $('step-code').addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.currentTarget, async () => {
      const code = $('code').value.replace(/\D/g, '');
      if (code.length !== 6) throw new Error('El código tiene 6 números.');
      const session = await api('verify', { email, code });
      update(session);
      if (session.isNew) step('step-name'); else finish();
    });
  });
  $('code').addEventListener('input', () => {
    const digits = $('code').value.replace(/\D/g, '').slice(0, 6);
    $('code').value = digits;
    if (digits.length === 6) $('step-code').requestSubmit();
  });
  $('resend').addEventListener('click', () => busy($('step-code'), async () => {
    await api('code', { email });
    $('code').value = '';
    $('code').focus();
    countdown();
  }));
  $('change-email').addEventListener('click', () => step('step-email'));
  $('step-name').addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.currentTarget, async () => {
      const name = $('name').value.trim();
      if (name) update(await api('name', { name }));
      finish();
    });
  });
  $('enter').addEventListener('click', () => require());
  $('account').addEventListener('click', () => {
    deleting = false;
    $('delete-account').textContent = 'Eliminar mi cuenta y mis cifras';
    $('account-email').textContent = account.user.email;
    step('step-account');
  });
  $('logout').addEventListener('click', () => busy($('step-account'), async () => { update(await api('logout', {})); dialog.close(); }));
  $('delete-account').addEventListener('click', () => {
    if (!deleting) { deleting = true; $('delete-account').textContent = 'Toca otra vez para eliminar. No se puede deshacer'; return; }
    busy($('step-account'), async () => { update(await api('delete-account', {})); dialog.close(); });
  });
  $('auth-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const done = waiting;
    waiting = null;
    if (done) done(Boolean(account.user)); // closing at the name step still leaves a valid session
  });

  // Without the server (for example, the folder opened as plain files) the site works as before, without accounts.
  account.start = api('session').then((session) => { account.ready = true; update(session); }).catch(() => {});
  root.WrappedAccount = account;
})(window);
