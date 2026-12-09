(function () {
  'use strict';

  var root = document.getElementById('ov');
  var key = root.dataset.key;
  var $ = function (id) { return document.getElementById(id); };
  var fmtN = new Intl.NumberFormat('es-CL');
  var state = null;
  var offset = 0;
  var synced = false;
  var lastList = '';
  var lastTimer = '';
  var themeFromUrl = new URLSearchParams(location.search).get('theme');

  var COIN = '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hue(name) { var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360; return h; }
  function avatar(b) {
    if (b.avatar) return '<img class="ov-av" src="' + esc(b.avatar) + '" alt="" referrerpolicy="no-referrer">';
    return '<span class="ov-av" style="--h:' + hue(b.name) + '">' + esc((String(b.name).replace(/^@/, '')[0] || '?').toUpperCase()) + '</span>';
  }
  function fmtTime(ms) {
    var s = Math.ceil(Math.max(0, ms) / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }
  function remaining() {
    if (!state) return 0;
    return state.status === 'running' ? state.ends_at - (Date.now() + offset) : state.remaining_ms;
  }

  var prevCoins = {};
  function render() {
    var s = state;
    $('ov-title').textContent = s.title || 'Subasta';
    var status = { idle: 'PRÓXIMA SUBASTA', running: 'EN VIVO', paused: 'EN PAUSA', ended: 'FINALIZADA' }[s.status];
    $('ov-status').textContent = s.closing ? 'CERRANDO' : status;
    root.dataset.status = s.closing ? 'closing' : s.status;

    var top = s.bidders.slice(0, 3);
    var html = top.length ? top.map(function (b, i) {
      var bump = prevCoins[b.id] !== undefined && prevCoins[b.id] < b.coins ? ' bump' : '';
      return '<li class="r' + (i + 1) + bump + '"><span class="ov-rank">' + (i + 1) + '</span>' + avatar(b) +
        '<span class="ov-name">' + esc(b.name) + '</span><span class="ov-coins">' + COIN + ' ' + fmtN.format(b.coins) + '</span></li>';
    }).join('') : '<li class="ov-empty">Envía un regalo para pujar</li>';
    if (html !== lastList) {
      $('ov-list').innerHTML = html;
      lastList = html;
    }
    prevCoins = {};
    s.bidders.forEach(function (b) { prevCoins[b.id] = b.coins; });

    var foot = [];
    if (s.min_bid > 0) foot.push('Puja mínima ' + fmtN.format(s.min_bid) + ' monedas');
    if (s.status === 'running' && s.snipe_window > 0 && s.snipe_left > 0) foot.push('Regalos al final suman ' + s.snipe_window + ' s');
    if (!foot.length) foot.push('Cada regalo suma a tu puja');
    $('ov-foot').textContent = foot.join(' · ');

    var w = $('ov-winner');
    if (s.status === 'ended') {
      w.hidden = false;
      root.classList.add('has-winner');
      if (s.result === 'winner' && s.winner) {
        $('ov-w-label').textContent = 'GANADOR';
        $('ov-w-av').innerHTML = avatar(s.winner);
        $('ov-w-name').textContent = s.winner.name;
        $('ov-w-coins').innerHTML = COIN + ' ' + fmtN.format(s.winner.coins) + ' monedas';
      } else {
        $('ov-w-label').textContent = s.result === 'tie' ? 'EMPATE' : 'SIN GANADOR';
        $('ov-w-av').innerHTML = '';
        $('ov-w-name').textContent = s.result === 'tie' ? 'Empate en el primer lugar' : (s.min_bid > 0 ? 'Nadie alcanzó la puja mínima' : 'No hubo pujas');
        $('ov-w-coins').textContent = '';
      }
      $('ov-w-prize').textContent = s.title || '';
    } else {
      w.hidden = true;
      root.classList.remove('has-winner');
    }
    tick();
  }

  function tick() {
    if (!state) return;
    var ms = remaining();
    var txt = fmtTime(ms);
    if (txt !== lastTimer) {
      $('ov-timer').textContent = txt;
      lastTimer = txt;
    }
    var sub = '';
    if (state.status === 'running' && (state.closing || ms <= 0)) sub = 'Contando los últimos regalos…';
    else if (state.status === 'running' && state.tie_used > 0) sub = 'Desempate';
    $('ov-sub').textContent = sub;
    root.classList.toggle('hot', state.status === 'running' && ms <= 10000);
  }

  async function poll() {
    try {
      var t0 = Date.now();
      var res = await fetch('/api/o/' + key + '/state', { cache: 'no-store' });
      var t1 = Date.now();
      if (res.ok) {
        var data = await res.json();
        var est = data.state.server_now - (t0 + (t1 - t0) / 2);
        offset = !synced || Math.abs(est - offset) > 400 ? est : offset * 0.8 + est * 0.2;
        synced = true;
        if (!themeFromUrl && data.theme) root.className = root.className.replace(/ov-(neon|oro|hielo|minimal)/, 'ov-' + data.theme);
        state = data.state;
        render();
      }
    } catch (e) {}
    setTimeout(poll, 1000);
  }

  // Gift reader inside the overlay, so gifts keep arriving while the overlay is on stream.
  (async function startConnector() {
    try {
      var res = await fetch('/api/o/' + key + '/connector', { cache: 'no-store' });
      var cfg = await res.json();
      if (!cfg.enabled) return;
      var c = new window.SubasTokConnector({
        endpoint: '/api/o/' + key + '/gifts',
        getConfig: async function () {
          var r = await fetch('/api/o/' + key + '/connector', { cache: 'no-store' });
          var d = await r.json();
          return d.enabled ? d : null;
        },
        onStatus: function (st) { root.dataset.conn = st; }
      });
      c.start();
    } catch (e) {}
  })();

  poll();
  (function loop() { tick(); requestAnimationFrame(loop); })();
})();
