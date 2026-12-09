<?php
declare(strict_types=1);

require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/auction.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = '/' . trim((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');

function json_out(array $data, int $code = 200): never
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_in(): array
{
    $raw = file_get_contents('php://input') ?: '';
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function api_user(): array
{
    $u = current_user();
    if (!$u) {
        json_out(['ok' => false, 'error' => 'Tu sesión terminó. Vuelve a entrar.'], 401);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' && ($_SERVER['HTTP_X_ST'] ?? '') !== '1') {
        json_out(['ok' => false, 'error' => 'Solicitud no válida.'], 400);
    }
    return $u;
}

function user_by_key(string $col, string $key): ?array
{
    if (!preg_match('/^[a-z0-9]{24}$/', $key)) {
        return null;
    }
    $u = q("SELECT * FROM st_users WHERE $col = ?", [$key])->fetch();
    return $u ?: null;
}

function public_settings(array $u): array
{
    $base = base_url();
    return [
        'name' => $u['name'],
        'email' => $u['email'],
        'tiktok_user' => $u['tiktok_user'],
        'has_euler_key' => $u['euler_key'] !== '',
        'theme' => $u['theme'],
        'connector_in_overlay' => (bool) $u['connector_in_overlay'],
        'overlay_url' => $base . '/o/' . $u['overlay_key'],
        'hook_url' => $base . '/api/hook/' . $u['hook_key'],
    ];
}

/** Gift list from a connector: [{key, uid, name, avatar, coins, gift}] */
function ingest(array $user, array $gifts, string $source): array
{
    $added = 0;
    foreach (array_slice($gifts, 0, 50) as $g) {
        if (!is_array($g) || empty($g['key']) || empty($g['uid']) || !isset($g['coins'])) {
            continue;
        }
        if (record_gift((int) $user['id'], $g, $source) === 'added') {
            $added++;
        }
    }
    return ['ok' => true, 'added' => $added];
}

$THEMES = ['neon' => 'Neón', 'oro' => 'Oro', 'hielo' => 'Hielo', 'minimal' => 'Minimal'];

try {
    // ---------- API ----------
    if (str_starts_with($path, '/api/')) {
        if ($path === '/api/state' && $method === 'GET') {
            $u = api_user();
            $a = refresh_auction((int) $u['id']);
            json_out(['ok' => true, 'state' => auction_state($a, true)]);
        }
        if ($path === '/api/me' && $method === 'GET') {
            $u = api_user();
            json_out(['ok' => true, 'settings' => public_settings($u)]);
        }
        if ($path === '/api/cmd' && $method === 'POST') {
            $u = api_user();
            $in = json_in();
            $res = run_command((int) $u['id'], (string) ($in['cmd'] ?? ''), $in);
            $res['state'] = auction_state(refresh_auction((int) $u['id']), true);
            json_out($res, $res['ok'] ? 200 : 422);
        }
        if ($path === '/api/settings' && $method === 'POST') {
            $u = api_user();
            $in = json_in();
            $tt = isset($in['tiktok_user']) ? ltrim(trim((string) $in['tiktok_user']), '@') : $u['tiktok_user'];
            if ($tt !== '' && !preg_match('/^[A-Za-z0-9._]{2,24}$/', $tt)) {
                json_out(['ok' => false, 'error' => 'El usuario de TikTok solo tiene letras, números, puntos y guiones bajos.'], 422);
            }
            $key = $u['euler_key'];
            if (array_key_exists('euler_key', $in)) {
                $key = trim((string) $in['euler_key']);
                if ($key !== '' && !preg_match('/^[A-Za-z0-9_\-.]{10,255}$/', $key)) {
                    json_out(['ok' => false, 'error' => 'La clave de Euler Stream no tiene un formato válido.'], 422);
                }
            }
            $theme = isset($in['theme']) && isset($THEMES[$in['theme']]) ? $in['theme'] : $u['theme'];
            $cio = array_key_exists('connector_in_overlay', $in) ? ($in['connector_in_overlay'] ? 1 : 0) : (int) $u['connector_in_overlay'];
            q('UPDATE st_users SET tiktok_user = ?, euler_key = ?, theme = ?, connector_in_overlay = ? WHERE id = ?',
                [$tt, $key, $theme, $cio, (int) $u['id']]);
            $fresh = q('SELECT * FROM st_users WHERE id = ?', [(int) $u['id']])->fetch();
            json_out(['ok' => true, 'settings' => public_settings($fresh)]);
        }
        if ($path === '/api/rotate' && $method === 'POST') {
            $u = api_user();
            $which = (json_in()['which'] ?? '') === 'hook' ? 'hook_key' : 'overlay_key';
            q("UPDATE st_users SET $which = ? WHERE id = ?", [rand_key(), (int) $u['id']]);
            $fresh = q('SELECT * FROM st_users WHERE id = ?', [(int) $u['id']])->fetch();
            json_out(['ok' => true, 'settings' => public_settings($fresh)]);
        }
        if ($path === '/api/connector' && $method === 'GET') {
            $u = api_user();
            json_out(['ok' => true, 'tiktok_user' => $u['tiktok_user'], 'key' => $u['euler_key']]);
        }
        if ($path === '/api/gifts' && $method === 'POST') {
            $u = api_user();
            json_out(ingest($u, (array) (json_in()['gifts'] ?? []), 'live'));
        }
        if (preg_match('#^/api/o/([a-z0-9]{24})/(state|gifts|connector)$#', $path, $m)) {
            $u = user_by_key('overlay_key', $m[1]);
            if (!$u) {
                json_out(['ok' => false, 'error' => 'Enlace de overlay no válido.'], 404);
            }
            if ($m[2] === 'state' && $method === 'GET') {
                $a = refresh_auction((int) $u['id']);
                json_out(['ok' => true, 'state' => auction_state($a, false), 'theme' => $u['theme']]);
            }
            if ($m[2] === 'connector' && $method === 'GET') {
                $on = (bool) $u['connector_in_overlay'] && $u['euler_key'] !== '' && $u['tiktok_user'] !== '';
                json_out(['ok' => true, 'enabled' => $on, 'tiktok_user' => $on ? $u['tiktok_user'] : '', 'key' => $on ? $u['euler_key'] : '']);
            }
            if ($m[2] === 'gifts' && $method === 'POST') {
                if (!(bool) $u['connector_in_overlay']) {
                    json_out(['ok' => false, 'error' => 'El conector del overlay está desactivado.'], 403);
                }
                if (!rate_ok('ov:' . $u['id'], 1200, 60)) {
                    json_out(['ok' => false, 'error' => 'Demasiadas solicitudes.'], 429);
                }
                json_out(ingest($u, (array) (json_in()['gifts'] ?? []), 'live'));
            }
        }
        if (preg_match('#^/api/hook/([a-z0-9]{24})$#', $path, $m)) {
            $u = user_by_key('hook_key', $m[1]);
            if (!$u) {
                json_out(['ok' => false, 'error' => 'Clave de webhook no válida.'], 404);
            }
            if (!rate_ok('hook:' . $u['id'], 1200, 60)) {
                json_out(['ok' => false, 'error' => 'Demasiadas solicitudes.'], 429);
            }
            $in = array_merge($_GET, $_POST, json_in());
            $uid = trim((string) ($in['username'] ?? $in['uniqueId'] ?? $in['user'] ?? ''));
            $uid = ltrim($uid, '@');
            $coins = (int) ($in['coins'] ?? $in['diamonds'] ?? 0);
            $count = max(1, (int) ($in['count'] ?? $in['repeatCount'] ?? 1));
            if (isset($in['diamondCount'])) {
                $coins = (int) $in['diamondCount'] * $count;
            }
            if ($uid === '' || $coins <= 0) {
                json_out(['ok' => false, 'error' => 'Faltan username y coins.'], 422);
            }
            $eventId = trim((string) ($in['id'] ?? $in['event_id'] ?? ''));
            $gift = [
                'key' => 'hook:' . ($eventId !== '' ? $eventId : bin2hex(random_bytes(8))),
                'uid' => 'tt:' . strtolower($uid),
                'name' => (string) ($in['nickname'] ?? $in['name'] ?? $uid),
                'avatar' => (string) ($in['avatar'] ?? $in['profilePictureUrl'] ?? ''),
                'coins' => $coins,
                'gift' => (string) ($in['gift'] ?? $in['giftName'] ?? ''),
            ];
            $r = record_gift((int) $u['id'], $gift, 'webhook');
            json_out(['ok' => true, 'result' => $r]);
        }
        json_out(['ok' => false, 'error' => 'No encontrado.'], 404);
    }

    // ---------- Pages ----------
    csrf_token(); // the cookie must be set before any output
    if (preg_match('#^/o/([a-z0-9]{24})$#', $path, $m)) {
        $overlayKey = $m[1];
        $owner = user_by_key('overlay_key', $overlayKey);
        if (!$owner) {
            http_response_code(404);
        }
        require __DIR__ . '/app/views/overlay.php';
        exit;
    }

    if ($path === '/salir' && $method === 'POST') {
        if (csrf_ok()) {
            end_session();
        }
        redirect('/');
    }

    if ($path === '/entrar' || $path === '/registro') {
        if (current_user()) {
            redirect('/panel');
        }
        $mode = $path === '/registro' ? 'register' : 'login';
        $error = '';
        $old = ['email' => '', 'name' => ''];
        if ($method === 'POST') {
            $email = strtolower(trim((string) ($_POST['email'] ?? '')));
            $pass = (string) ($_POST['password'] ?? '');
            $old['email'] = $email;
            if (!csrf_ok()) {
                $error = 'La página expiró. Inténtalo de nuevo.';
            } elseif (!rate_ok('auth:' . client_ip(), 20, 900)) {
                $error = 'Demasiados intentos. Espera unos minutos.';
            } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $error = 'Escribe un correo válido.';
            } elseif ($mode === 'register') {
                $name = clean_name((string) ($_POST['name'] ?? ''), 80);
                $old['name'] = $name;
                if ($name === '') {
                    $error = 'Escribe tu nombre.';
                } elseif (strlen($pass) < 8) {
                    $error = 'La contraseña debe tener al menos 8 caracteres.';
                } elseif (q('SELECT id FROM st_users WHERE email = ?', [$email])->fetch()) {
                    $error = 'Ya existe una cuenta con ese correo. Entra con tu contraseña.';
                } else {
                    q('INSERT INTO st_users (email, name, pass_hash, overlay_key, hook_key) VALUES (?, ?, ?, ?, ?)',
                        [$email, $name, password_hash($pass, PASSWORD_DEFAULT), rand_key(), rand_key()]);
                    start_session((int) db()->lastInsertId());
                    redirect('/panel');
                }
            } else {
                $u = q('SELECT * FROM st_users WHERE email = ?', [$email])->fetch();
                if (!$u || !password_verify($pass, $u['pass_hash'])) {
                    $error = 'Correo o contraseña incorrectos.';
                } else {
                    start_session((int) $u['id']);
                    redirect('/panel');
                }
            }
        }
        require __DIR__ . '/app/views/auth.php';
        exit;
    }

    if ($path === '/panel') {
        $user = current_user();
        if (!$user) {
            redirect('/entrar');
        }
        require __DIR__ . '/app/views/panel.php';
        exit;
    }

    if ($path === '/') {
        $user = current_user();
        require __DIR__ . '/app/views/landing.php';
        exit;
    }

    http_response_code(404);
    $user = current_user();
    $notFound = true;
    require __DIR__ . '/app/views/landing.php';
} catch (Throwable $ex) {
    error_log('[subastok] ' . $ex->getMessage() . ' @ ' . $ex->getFile() . ':' . $ex->getLine());
    if (str_starts_with($path, '/api/')) {
        json_out(['ok' => false, 'error' => 'Error del servidor. Inténtalo de nuevo.'], 500);
    }
    http_response_code(500);
    echo '<!doctype html><meta charset="utf-8"><title>SubasTok</title><body style="font-family:system-ui;background:#0A0A0F;color:#eee;padding:40px">Ocurrió un error. Recarga la página en unos segundos.</body>';
}
