<?php
require __DIR__ . '/partials.php';
page_head(isset($notFound) ? 'Página no encontrada · SubasTok' : 'SubasTok · Subastas en vivo para TikTok LIVE', 'landing');
?>
<header class="topbar">
  <?= brand() ?>
  <nav>
    <?php if (!empty($user)): ?>
      <a class="btn btn-primary" href="/panel">Ir al panel <?= icon('arrow-right', 16) ?></a>
    <?php else: ?>
      <a class="btn btn-ghost" href="/entrar">Entrar</a>
      <a class="btn btn-primary" href="/registro">Crear cuenta</a>
    <?php endif; ?>
  </nav>
</header>

<?php if (isset($notFound)): ?>
<main class="hero small">
  <h1>No encontramos esa página</h1>
  <p class="lead">Revisa el enlace o vuelve al inicio.</p>
  <a class="btn btn-primary" href="/">Volver al inicio</a>
</main>
<?php else: ?>
<main>
  <section class="hero">
    <div class="hero-copy">
      <span class="pill"><?= icon('radio', 14) ?> Para TikTok LIVE</span>
      <h1>Subasta tu premio en vivo.<br><span class="grad">El que más regala, gana.</span></h1>
      <p class="lead">Conecta tu usuario de TikTok y SubasTok cuenta cada regalo como una puja en tiempo real.
        Pon el overlay en TikTok LIVE Studio u OBS y controla la subasta desde tu celular.</p>
      <div class="cta">
        <a class="btn btn-primary btn-lg" href="<?= !empty($user) ? '/panel' : '/registro' ?>">Empezar gratis <?= icon('arrow-right', 18) ?></a>
        <a class="btn btn-ghost btn-lg" href="#como">Cómo funciona</a>
      </div>
    </div>
    <div class="hero-demo" aria-hidden="true">
      <div class="ov ov-neon demo">
        <div class="ov-card">
          <div class="ov-head"><span class="ov-live">EN VIVO</span><span class="ov-title">Polerón edición limitada</span></div>
          <div class="ov-timer"><span class="demo-timer">0:42</span></div>
          <ol class="ov-list">
            <li class="r1"><span class="ov-rank">1</span><span class="ov-av" style="--h:330">C</span><span class="ov-name">camila.rz</span><span class="ov-coins"><?= icon('coins', 16) ?> 1.250</span></li>
            <li class="r2"><span class="ov-rank">2</span><span class="ov-av" style="--h:180">M</span><span class="ov-name">matias_99</span><span class="ov-coins"><?= icon('coins', 16) ?> 980</span></li>
            <li class="r3"><span class="ov-rank">3</span><span class="ov-av" style="--h:45">J</span><span class="ov-name">jose.live</span><span class="ov-coins"><?= icon('coins', 16) ?> 400</span></li>
          </ol>
          <div class="ov-foot">Puja mínima 100 monedas</div>
        </div>
      </div>
      <p class="demo-note">Ejemplo del overlay</p>
    </div>
  </section>

  <section id="como" class="features">
    <article>
      <div class="f-ic"><?= icon('zap', 22) ?></div>
      <h3>Regalos en tiempo real</h3>
      <p>Cada regalo suma monedas al total de quien lo envía. Varios regalos chicos pueden superar a uno grande.</p>
    </article>
    <article>
      <div class="f-ic"><?= icon('smartphone', 22) ?></div>
      <h3>Control desde otro dispositivo</h3>
      <p>Entra con la misma cuenta en tu celular: inicia, pausa, agrega tiempo o corrige pujas mientras transmites.</p>
    </article>
    <article>
      <div class="f-ic"><?= icon('shield', 22) ?></div>
      <h3>Reglas claras</h3>
      <p>Puja mínima, tiempo extra cuando alguien regala en los últimos segundos y desempate automático.</p>
    </article>
    <article>
      <div class="f-ic"><?= icon('monitor', 22) ?></div>
      <h3>Overlay listo para transmitir</h3>
      <p>Copia el enlace y agrégalo como fuente de enlace en TikTok LIVE Studio o fuente de navegador en OBS.</p>
    </article>
  </section>

  <section class="steps">
    <h2>En tres pasos</h2>
    <ol>
      <li><b>Crea tu cuenta</b> y escribe tu usuario de TikTok.</li>
      <li><b>Agrega el overlay</b> a tu transmisión con un enlace.</li>
      <li><b>Inicia la subasta</b>: el contador corre y gana quien más regale.</li>
    </ol>
    <a class="btn btn-primary btn-lg" href="<?= !empty($user) ? '/panel' : '/registro' ?>">Crear mi subasta <?= icon('arrow-right', 18) ?></a>
  </section>
</main>
<?php endif; ?>
<footer class="foot">SubasTok · No está afiliado a TikTok.</footer>
</body>
</html>
