(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var state = null;
  var settings = null;
  var offset = 0; // server clock - local clock
  var lastAuctionId = null;
  var busy = false;

  var STATUS = { idle: 'Lista', running: 'En curso', paused: 'En pausa', ended: 'Terminada' };
  var fmtN = new Intl.NumberFormat('es-CL');

  function icon(name) {
    var p = {
      play: '<polygon points="6 3 20 12 6 21 6 3"/>',
      pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
      pencil: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>',
      trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
      coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'
    }[name] || '';
    return '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(text, bad) {
    var t = $('toast');
    t.textContent = text;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.className = 'toast'; }, 2800);
  }

  async function api(path, body) {
    var opts = { credentials: 'same-origin', headers: { 'X-ST': '1' } };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    var res = await fetch(path, opts);
    if (res.status === 401) { location.href = '/entrar'; throw new Error('auth'); }
    var data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok || data.ok === false) throw new Error(data.error || 'No se pudo completar la acción.');
    return data;
  }

  function fmtTime(ms) {
    var s = Math.ceil(Math.max(0, ms) / 1000);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }

  function remaining() {
    if (!state) return 0;
    if (state.status === 'running') return state.ends_at - (Date.now() + offset);
    return state.remaining_ms;
  }

  function initials(name) { return (String(name).replace(/^@/, '').trim()[0] || '?').toUpperCase(); }
  function hue(name) { var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360; return h; }
  function avatar(b, cls) {
    if (b.avatar) return '<img class="' + cls + '" src="' + esc(b.avatar) + '" alt="" referrerpolicy="no-referrer" loading="lazy">';
    return '<span class="' + cls + ' av-fallback" style="--h:' + hue(b.name) + '">' + esc(initials(b.name)) + '</span>';
  }

  // ---------- Rendering ----------

  function applyState(s, t0, t1) {
    if (t0 !== undefined) {
      var rtt = t1 - t0;
      var est = s.server_now - (t0 + rtt / 2);
      offset = Math.abs(est - offset) > 400 || !applyState.synced ? est : offset * 0.8 + est * 0.2;
      applyState.synced = true;
    }
    var newRound = lastAuctionId !== s.id;
    lastAuctionId = s.id;
    state = s;
    render(newRound);
  }

  function render(newRound) {
    var s = state;
    var title = $('title');
    if (document.activeElement !== title) title.value = s.title;

    var st = $('status');
    var label = STATUS[s.status];
    if (s.closing) label = 'Cerrando';
    st.textContent = label;
    st.className = 'badge b-' + (s.closing ? 'closing' : s.status);

    $('total').textContent = fmtN.format(s.total);

    var main = $('btn-main');
    var mainIcon = 'play', mainText = 'Iniciar', mainDisabled = false;
    if (s.status === 'running') { mainIcon = 'pause'; mainText = 'Pausar'; }
    else if (s.status === 'paused') { mainText = 'Reanudar'; }
    else if (s.status === 'ended') { mainText = 'Iniciar'; mainDisabled = true; }
    main.innerHTML = icon(mainIcon) + '<span>' + mainText + '</span>';
    main.disabled = mainDisabled;
    $('btn-finish').disabled = !(s.status === 'running' || s.status === 'paused');
    $('btn-new').classList.toggle('btn-primary', s.status === 'ended');
    $('btn-new').classList.toggle('btn-ghost', s.status !== 'ended');

    // Rules form: refill when a new round loads or when it is closed.
    var form = $('rules-form');
    if (newRound || !$('rules').open) {
      form.duration.value = Math.round(s.duration_ms / 1000);
      form.min_bid.value = s.min_bid;
      form.snipe_window.value = s.snipe_window;
      form.snipe_max.value = s.snipe_max;
      form.tie_overtime.checked = s.tie_overtime;
    }
    form.duration.disabled = s.status !== 'idle';
    $('duration-hint').textContent = s.status === 'idle' ? 'Se puede cambiar antes de iniciar.' : 'Para cambiar el tiempo ahora usa los botones de Tiempo.';

    document.querySelectorAll('[data-snipe]').forEach(function (b) {
      b.classList.toggle('active', Number(b.dataset.snipe) === s.snipe_window);
    });
    if (document.activeElement !== $('snipe-custom')) $('snipe-custom').value = s.snipe_window;

    // Board
    var board = $('board');
    var editing = board.querySelector('input:focus');
    if (!editing) {
      board.innerHTML = s.bidders.map(function (b, i) {
        var below = s.min_bid > 0 && b.coins < s.min_bid;
        var win = s.winner && s.winner.id === b.id;
        return '<li class="bid' + (i < 3 ? ' top top' + (i + 1) : '') + (win ? ' winner' : '') + (below ? ' below' : '') + '" data-id="' + b.id + '">' +
          '<span class="rank">' + (win ? icon('trophy') : i + 1) + '</span>' + avatar(b, 'av') +
          '<span class="name">' + esc(b.name) + (b.manual ? ' <em class="tag">manual</em>' : '') + '</span>' +
          '<span class="coins">' + icon('coins') + ' <span class="c">' + fmtN.format(b.coins) + '</span></span>' +
          '<span class="acts"><button class="icon-btn" data-edit="' + b.id + '" title="Editar monedas">' + icon('pencil') + '</button>' +
          '<button class="icon-btn danger" data-del="' + b.id + '" title="Quitar">' + icon('trash') + '</button></span></li>';
      }).join('');
    }
    $('count').textContent = s.bidders.length ? s.bidders.length + (s.bidders.length === 1 ? ' participante' : ' participantes') : 'Sin pujas todavía';

    var recent = $('recent');
    recent.innerHTML = s.recent && s.recent.length ? s.recent.map(function (g) {
      var src = g.source === 'manual' ? 'a mano' : g.source === 'webhook' ? 'webhook' : (g.gift || 'regalo');
      return '<li><span class="r-name">' + esc(g.name) + '</span><span class="r-gift">' + esc(src) + '</span><span class="r-coins">+' + fmtN.format(g.coins) + '</span></li>';
    }).join('') : '<li class="muted">Aquí aparecen los regalos de esta ronda.</li>';

    tick();
  }

  function tick() {
    if (!state) return;
    var s = state;
    var ms = remaining();
    var timer = $('timer');
    timer.textContent = fmtTime(ms);
    timer.className = 'timer' + (s.status === 'running' && ms <= 10000 ? ' hot' : '') + (s.status === 'paused' ? ' paused' : '') + (s.status === 'ended' ? ' done' : '');
    var note = '';
    if (s.status === 'ended') {
      if (s.result === 'winner' && s.winner) note = 'Ganó ' + s.winner.name + ' con ' + fmtN.format(s.winner.coins) + ' monedas';
      else if (s.result === 'tie') note = 'Terminó en empate';
      else note = s.min_bid > 0 ? 'Nadie alcanzó la puja mínima' : 'Terminó sin pujas';
    } else if (s.closing || (s.status === 'running' && ms <= 0)) {
      note = 'Contando los últimos regalos…';
    } else if (s.status === 'running' && s.snipe_window > 0) {
      note = s.snipe_left > 0 ? 'Antisnipe: un regalo en los últimos ' + s.snipe_window + ' s reinicia el reloj a ' + s.snipe_window + ' s · quedan ' + s.snipe_left : 'Antisnipe agotado en esta ronda';
    } else if (s.status === 'idle') {
      note = 'Lista para iniciar';
    }
    if (s.tie_used > 0 && s.status === 'running') note = 'Desempate en curso';
    $('timer-note').textContent = note;
  }

  // ---------- Polling ----------

  async function poll() {
    try {
      var t0 = Date.now();
      var data = await api('/api/state');
      applyState(data.state, t0, Date.now());
      document.body.classList.remove('offline');
    } catch (e) {
      if (e.message !== 'auth') document.body.classList.add('offline');
    }
    setTimeout(poll, document.hidden ? 3000 : 1000);
  }

  async function cmd(name, extra) {
    if (busy) return;
    busy = true;
    try {
      var t0 = Date.now();
      var data = await api('/api/cmd', Object.assign({ cmd: name }, extra || {}));
      if (data.state) applyState(data.state, t0, Date.now());
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    } finally {
      busy = false;
    }
  }

  // ---------- Events ----------

  $('btn-main').addEventListener('click', function () {
    if (!state) return;
    if (state.status === 'idle') cmd('start');
    else if (state.status === 'running') cmd('pause');
    else if (state.status === 'paused') cmd('resume');
  });
  $('btn-finish').addEventListener('click', function () {
    if (confirm('¿Terminar la subasta ahora? Gana quien va primero.')) cmd('finish');
  });
  $('btn-new').addEventListener('click', function () {
    if (state && (state.status === 'running' || state.status === 'paused') && !confirm('La ronda actual sigue en curso. ¿Empezar una nueva de todos modos?')) return;
    cmd('new_round').then(function (ok) { if (ok) toast('Nueva ronda lista'); });
  });
  document.querySelectorAll('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () { cmd('add_time', { seconds: Number(b.dataset.add) }); });
  });

  function setSnipe(sec) {
    sec = Math.max(0, Math.min(300, Math.floor(Number(sec) || 0)));
    cmd('settings', { snipe_window: sec }).then(function (ok) {
      if (ok) toast(sec ? 'Antisnipe: ' + sec + ' s' : 'Antisnipe apagado');
    });
  }
  document.querySelectorAll('[data-snipe]').forEach(function (b) {
    b.addEventListener('click', function () { setSnipe(b.dataset.snipe); });
  });
  $('snipe-custom').addEventListener('change', function () { setSnipe(this.value); });
  $('snipe-custom').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });

  var titleTimer;
  $('title').addEventListener('input', function () {
    clearTimeout(titleTimer);
    var v = this.value;
    titleTimer = setTimeout(function () { cmd('settings', { title: v }); }, 600);
  });
  $('title').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });

  $('rules-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    var body = {
      min_bid: Number(f.min_bid.value || 0),
      snipe_window: Number(f.snipe_window.value || 0),
      snipe_max: Number(f.snipe_max.value || 0),
      tie_overtime: f.tie_overtime.checked
    };
    if (!f.duration.disabled) body.duration = Number(f.duration.value || 60);
    cmd('settings', body).then(function (ok) {
      if (ok) { toast('Reglas guardadas'); $('rules').open = false; render(false); }
    });
  });

  $('add-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    cmd('bidder_add', { name: f.name.value, coins: Number(f.coins.value) }).then(function (ok) {
      if (ok) { f.reset(); toast('Participante agregado'); }
    });
  });

  $('board').addEventListener('click', function (e) {
    var edit = e.target.closest('[data-edit]');
    var del = e.target.closest('[data-del]');
    if (edit) {
      var li = edit.closest('li');
      var id = Number(edit.dataset.edit);
      var b = state.bidders.find(function (x) { return x.id === id; });
      if (!b) return;
      li.querySelector('.coins').innerHTML = '<input class="coin-edit" type="number" min="0" value="' + b.coins + '">';
      li.querySelector('.acts').innerHTML = '<button class="icon-btn ok" data-save="' + id + '" title="Guardar">' + icon('check') + '</button>' +
        '<button class="icon-btn" data-cancel title="Cancelar">' + icon('x') + '</button>';
      var input = li.querySelector('input');
      input.focus();
      input.select();
      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') li.querySelector('[data-save]').click();
        if (ev.key === 'Escape') { input.blur(); render(false); }
      });
      return;
    }
    var save = e.target.closest('[data-save]');
    if (save) {
      var val = Number(save.closest('li').querySelector('input').value);
      document.activeElement.blur();
      cmd('bidder_set', { id: Number(save.dataset.save), coins: Math.max(0, Math.floor(val || 0)) });
      return;
    }
    if (e.target.closest('[data-cancel]')) { document.activeElement.blur(); render(false); return; }
    if (del) {
      var bd = state.bidders.find(function (x) { return x.id === Number(del.dataset.del); });
      if (bd && confirm('¿Quitar a ' + bd.name + ' de esta ronda?')) cmd('bidder_remove', { id: bd.id });
    }
  });
  // Keep the edit row alive while the input is focused; when it loses focus without saving, re-render.
  $('board').addEventListener('focusout', function () {
    setTimeout(function () { if (!$('board').querySelector('input:focus')) render(false); }, 150);
  });

  // ---------- Settings ----------

  function fillSettings(s) {
    settings = s;
    var f = $('tt-form');
    if (document.activeElement !== f.tiktok_user) f.tiktok_user.value = s.tiktok_user;
    f.euler_key.value = '';
    f.euler_key.placeholder = s.has_euler_key ? 'Clave guardada (escribe para cambiarla)' : 'Pega tu clave';
    f.connector_in_overlay.checked = s.connector_in_overlay;
    $('overlay-url').value = s.overlay_url;
    $('overlay-open').href = s.overlay_url;
    $('theme').value = s.theme;
    $('hook-url').value = s.hook_url;
    $('hook-example').textContent = s.hook_url + '?username={username}&nickname={nickname}&coins={coins}';
  }

  $('tt-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target;
    var body = { tiktok_user: f.tiktok_user.value, connector_in_overlay: f.connector_in_overlay.checked };
    if (f.euler_key.value.trim()) body.euler_key = f.euler_key.value.trim();
    try {
      var data = await api('/api/settings', body);
      fillSettings(data.settings);
      toast('Conexión guardada');
      if (connector && !connector.stopped) { connector.stop(); connector.start(); }
    } catch (err) { toast(err.message, true); }
  });

  $('theme').addEventListener('change', async function () {
    try {
      var data = await api('/api/settings', { theme: this.value });
      fillSettings(data.settings);
      toast('Estilo del overlay actualizado');
    } catch (err) { toast(err.message, true); }
  });

  function rotate(which, text) {
    return async function () {
      if (!confirm(text)) return;
      try {
        var data = await api('/api/rotate', { which: which });
        fillSettings(data.settings);
        toast('Listo. Actualiza el enlace donde lo usabas.');
      } catch (err) { toast(err.message, true); }
    };
  }
  $('rotate-overlay').addEventListener('click', rotate('overlay', 'El enlace actual del overlay dejará de funcionar. ¿Continuar?'));
  $('rotate-hook').addEventListener('click', rotate('hook', 'La URL actual del webhook dejará de funcionar. ¿Continuar?'));

  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var input = $(b.dataset.copy);
      var done = function () { toast('Copiado'); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(input.value).then(done, function () { input.select(); document.execCommand('copy'); done(); });
      else { input.select(); document.execCommand('copy'); done(); }
    });
  });

  // ---------- Connector on this device ----------

  var connector = null;
  var chip = $('live-chip');
  function setChip(st, text) {
    chip.className = 'chip chip-' + st;
    $('live-chip-text').textContent = st === 'on' ? 'TikTok conectado' : st === 'wait' ? 'Conectando…' : st === 'error' ? 'Revisa la conexión' : 'TikTok desconectado';
    $('connect-msg').textContent = text || '';
    var btn = $('btn-connect');
    var running = connector && !connector.stopped;
    btn.querySelector('span').textContent = running ? 'Desconectar este dispositivo' : 'Conectar en este dispositivo';
  }

  connector = new window.SubasTokConnector({
    endpoint: '/api/gifts',
    headers: { 'X-ST': '1' },
    getConfig: async function () { return api('/api/connector'); },
    onStatus: setChip
  });

  $('btn-connect').addEventListener('click', function () {
    if (!connector.stopped) {
      connector.stop();
      localStorage.removeItem('st_connect_here');
    } else {
      localStorage.setItem('st_connect_here', '1');
      connector.start();
    }
    setChip(connector.stopped ? 'off' : 'wait', connector.stopped ? 'Este dispositivo no está leyendo regalos.' : 'Conectando…');
  });

  // ---------- Boot ----------

  (async function boot() {
    try {
      var me = await api('/api/me');
      fillSettings(me.settings);
      if (localStorage.getItem('st_connect_here') === '1') connector.start();
      else setChip('off', me.settings.connector_in_overlay && me.settings.has_euler_key && me.settings.tiktok_user
        ? 'El overlay lee los regalos mientras esté abierto en tu transmisión. También puedes conectar este dispositivo.'
        : 'Guarda tu usuario y la clave para empezar a leer regalos.');
    } catch (e) {}
    poll();
    (function loop() { tick(); requestAnimationFrame(loop); })();
  })();
})();
