<?php
$theme = $owner['theme'] ?? 'neon';
if (isset($_GET['theme']) && in_array($_GET['theme'], ['neon', 'oro', 'hielo', 'minimal'], true)) {
    $theme = $_GET['theme'];
}
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>SubasTok · Overlay</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/app.css?v=<?= ST_VERSION ?>">
</head>
<body class="overlay-page">
<?php if (!$owner): ?>
  <div class="ov-error">Enlace de overlay no válido. Copia el enlace nuevo desde tu panel.</div>
<?php else: ?>
<div id="ov" class="ov ov-<?= htmlspecialchars($theme) ?>" data-key="<?= htmlspecialchars($overlayKey) ?>">
  <div class="ov-card">
    <div class="ov-head"><span class="ov-live" id="ov-status">EN VIVO</span><span class="ov-title" id="ov-title"></span></div>
    <div class="ov-timer"><span id="ov-timer">0:00</span></div>
    <div class="ov-sub" id="ov-sub"></div>
    <ol class="ov-list" id="ov-list"></ol>
    <div class="ov-foot" id="ov-foot"></div>
  </div>
  <div class="ov-winner" id="ov-winner" hidden>
    <div class="ov-w-label" id="ov-w-label">GANADOR</div>
    <div class="ov-w-av" id="ov-w-av"></div>
    <div class="ov-w-name" id="ov-w-name"></div>
    <div class="ov-w-coins" id="ov-w-coins"></div>
    <div class="ov-w-prize" id="ov-w-prize"></div>
  </div>
</div>
<script src="/assets/connector.js?v=<?= ST_VERSION ?>"></script>
<script src="/assets/overlay.js?v=<?= ST_VERSION ?>"></script>
<?php endif; ?>
</body>
</html>
