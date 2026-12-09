<?php
require __DIR__ . '/partials.php';
$isReg = $mode === 'register';
page_head(($isReg ? 'Crear cuenta' : 'Entrar') . ' · SubasTok', 'auth-page');
?>
<main class="auth">
  <div class="auth-card">
    <?= brand() ?>
    <h1><?= $isReg ? 'Crea tu cuenta' : 'Entra a tu panel' ?></h1>
    <p class="muted"><?= $isReg ? 'Gratis. Después conectas tu TikTok.' : 'Usa la misma cuenta en todos tus dispositivos.' ?></p>
    <?php if ($error): ?><div class="alert"><?= e($error) ?></div><?php endif; ?>
    <form method="post" action="<?= $isReg ? '/registro' : '/entrar' ?>" novalidate>
      <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
      <?php if ($isReg): ?>
        <label>Nombre<input name="name" autocomplete="name" required maxlength="80" value="<?= e($old['name']) ?>"></label>
      <?php endif; ?>
      <label>Correo<input type="email" name="email" autocomplete="email" required value="<?= e($old['email']) ?>"></label>
      <label>Contraseña<input type="password" name="password" autocomplete="<?= $isReg ? 'new-password' : 'current-password' ?>" required minlength="<?= $isReg ? 8 : 1 ?>"></label>
      <button class="btn btn-primary btn-block" type="submit"><?= $isReg ? 'Crear cuenta' : 'Entrar' ?></button>
    </form>
    <p class="switch">
      <?php if ($isReg): ?>¿Ya tienes cuenta? <a href="/entrar">Entra</a>
      <?php else: ?>¿Primera vez? <a href="/registro">Crea tu cuenta</a><?php endif; ?>
    </p>
  </div>
</main>
</body>
</html>
