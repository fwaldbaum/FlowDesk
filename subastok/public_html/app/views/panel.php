<?php
require __DIR__ . '/partials.php';
page_head('Panel · SubasTok', 'panel-page');
?>
<header class="topbar app">
  <?= brand() ?>
  <div class="top-right">
    <span id="live-chip" class="chip chip-off" title="Conexión con TikTok LIVE en este dispositivo"><span class="dot"></span><span id="live-chip-text">TikTok desconectado</span></span>
    <form method="post" action="/salir">
      <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
      <button class="btn btn-ghost btn-sm" type="submit" title="Salir"><?= icon('log-out', 16) ?><span class="hide-sm">Salir</span></button>
    </form>
  </div>
</header>

<main class="panel">
  <section class="col-main">
    <div class="card auction">
      <div class="auction-top">
        <div class="title-wrap">
          <label class="sr" for="title">Premio</label>
          <input id="title" class="title-input" maxlength="120" placeholder="Premio de la subasta">
          <span id="status" class="badge">Lista</span>
        </div>
        <div class="total"><?= icon('coins', 16) ?> <span id="total">0</span> <span class="muted">en total</span></div>
      </div>

      <div class="timer-row">
        <div id="timer" class="timer">1:00</div>
        <div id="timer-note" class="timer-note"></div>
      </div>

      <div class="controls">
        <button id="btn-main" class="btn btn-primary btn-lg"><?= icon('play', 18) ?><span>Iniciar</span></button>
        <button id="btn-finish" class="btn btn-ghost btn-lg"><?= icon('flag', 18) ?><span>Terminar ahora</span></button>
        <button id="btn-new" class="btn btn-ghost btn-lg"><?= icon('refresh', 18) ?><span>Nueva ronda</span></button>
      </div>

      <div class="time-adjust">
        <span class="lbl"><?= icon('clock', 16) ?> Tiempo</span>
        <button class="btn btn-chip" data-add="-10">-10 s</button>
        <button class="btn btn-chip" data-add="10">+10 s</button>
        <button class="btn btn-chip" data-add="30">+30 s</button>
        <button class="btn btn-chip" data-add="60">+1 min</button>
        <button class="btn btn-chip" data-add="300">+5 min</button>
      </div>

      <div class="time-adjust snipe-row">
        <span class="lbl"><?= icon('shield', 16) ?> Antisnipe</span>
        <button class="btn btn-chip" data-snipe="0">Apagado</button>
        <button class="btn btn-chip" data-snipe="5">5 s</button>
        <button class="btn btn-chip" data-snipe="10">10 s</button>
        <button class="btn btn-chip" data-snipe="15">15 s</button>
        <button class="btn btn-chip" data-snipe="30">30 s</button>
        <button class="btn btn-chip" data-snipe="60">1 min</button>
        <span class="snipe-custom"><input id="snipe-custom" type="number" min="0" max="300" step="1" aria-label="Segundos de antisnipe"><span class="muted">s</span></span>
      </div>

      <details class="rules" id="rules">
        <summary><?= icon('settings', 16) ?> Reglas de la ronda</summary>
        <form id="rules-form" class="rules-grid">
          <label>Duración (segundos)<input type="number" name="duration" min="5" max="86400" step="1"><small id="duration-hint">Se puede cambiar antes de iniciar.</small></label>
          <label>Puja mínima (monedas)<input type="number" name="min_bid" min="0" max="10000000" step="1"><small>Quien no la alcance no puede ganar.</small></label>
          <label>Tiempo antisnipe (segundos)<input type="number" name="snipe_window" min="0" max="300" step="1"><small>Si alguien regala cuando quedan menos de estos segundos, el reloj vuelve a este tiempo. 0 lo desactiva.</small></label>
          <label>Máximo de extensiones antisnipe<input type="number" name="snipe_max" min="0" max="50" step="1"><small>Cuántas veces puede extenderse por ronda.</small></label>
          <label class="check"><input type="checkbox" name="tie_overtime"> Desempate: si hay empate al final, se agregan 30 s (hasta 5 veces)</label>
          <div class="rules-actions"><button class="btn btn-primary" type="submit"><?= icon('check', 16) ?> Guardar reglas</button></div>
        </form>
      </details>
    </div>

    <div class="card">
      <div class="card-head">
        <h2><?= icon('trophy', 18) ?> Pujas</h2>
        <span class="muted" id="count">Sin pujas todavía</span>
      </div>
      <ol id="board" class="board"></ol>
      <form id="add-form" class="add-form">
        <span class="lbl"><?= icon('user-plus', 16) ?> Agregar participante</span>
        <input name="name" maxlength="60" placeholder="Nombre o @usuario" required>
        <input name="coins" type="number" min="1" max="10000000" placeholder="Monedas" required>
        <button class="btn btn-primary" type="submit"><?= icon('plus', 16) ?> Agregar</button>
      </form>
      <p class="hint">Úsalo si un regalo no se cargó. Si el nombre ya está en la lista, las monedas se suman.</p>
    </div>
  </section>

  <aside class="col-side">
    <div class="card">
      <div class="card-head"><h2><?= icon('radio', 18) ?> TikTok LIVE</h2></div>
      <form id="tt-form" class="stack">
        <label>Tu usuario de TikTok
          <div class="input-prefix"><span>@</span><input name="tiktok_user" maxlength="24" placeholder="tu_usuario" autocomplete="off"></div>
        </label>
        <label>Clave de Euler Stream
          <input name="euler_key" type="password" autocomplete="off" placeholder="Pega tu clave">
          <small id="key-hint">TikTok no da una API pública de regalos; Euler Stream entrega los regalos de tu LIVE. La clave es gratis en eulerstream.com.</small>
        </label>
        <label class="check"><input type="checkbox" name="connector_in_overlay"> Leer regalos también desde el overlay (recomendado)</label>
        <button class="btn btn-primary btn-block" type="submit"><?= icon('check', 16) ?> Guardar conexión</button>
      </form>
      <div class="connect-box">
        <button id="btn-connect" class="btn btn-ghost btn-block"><?= icon('zap', 16) ?> <span>Conectar en este dispositivo</span></button>
        <p id="connect-msg" class="hint"></p>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h2><?= icon('monitor', 18) ?> Overlay</h2></div>
      <p class="hint">Agrégalo en TikTok LIVE Studio como fuente <b>Enlace</b>, o en OBS como <b>Navegador</b> (ancho 600, alto 700).</p>
      <div class="copy-row"><input id="overlay-url" readonly><button class="btn btn-ghost" data-copy="overlay-url" title="Copiar"><?= icon('copy', 16) ?></button></div>
      <div class="row2">
        <label>Estilo
          <select id="theme">
            <option value="neon">Neón</option>
            <option value="oro">Oro</option>
            <option value="hielo">Hielo</option>
            <option value="minimal">Minimal</option>
          </select>
        </label>
        <a id="overlay-open" class="btn btn-ghost" target="_blank" rel="noopener"><?= icon('external', 16) ?> Ver</a>
      </div>
      <button id="rotate-overlay" class="btn btn-link"><?= icon('refresh', 14) ?> Generar enlace nuevo</button>
    </div>

    <div class="card">
      <details>
        <summary class="card-head"><h2><?= icon('webhook', 18) ?> Webhook (TikFinity, Streamer.bot)</h2></summary>
        <p class="hint">Si ya usas otra herramienta que lee tus regalos, haz que llame a esta URL en cada regalo con <code>username</code>, <code>nickname</code> y <code>coins</code> (GET o POST).</p>
        <div class="copy-row"><input id="hook-url" readonly><button class="btn btn-ghost" data-copy="hook-url" title="Copiar"><?= icon('copy', 16) ?></button></div>
        <p class="hint mono" id="hook-example"></p>
        <button id="rotate-hook" class="btn btn-link"><?= icon('refresh', 14) ?> Generar URL nueva</button>
      </details>
    </div>

    <div class="card">
      <div class="card-head"><h2><?= icon('zap', 18) ?> Últimos regalos</h2></div>
      <ul id="recent" class="recent"><li class="muted">Aquí aparecen los regalos de esta ronda.</li></ul>
    </div>
  </aside>
</main>

<div id="toast" class="toast" role="status" aria-live="polite"></div>
<script src="/assets/connector.js?v=<?= ST_VERSION ?>"></script>
<script src="/assets/panel.js?v=<?= ST_VERSION ?>"></script>
</body>
</html>
