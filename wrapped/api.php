<?php
declare(strict_types=1);

/**
 * Accounts with a 6-digit code by email, and each person's saved recaps (figures only).
 * Settings and secrets live outside the public folder: ../<folder>_privado/config.php (see config.example.php).
 */

const CODE_MINUTES = 10;
const CODE_ATTEMPTS = 5;
const SESSION_DAYS = 90;
const MAX_RECAP_BYTES = 24000;
const SONG_SECONDS = 7200;
const MAX_SONG_BYTES = 1500000;
const MAX_SONGS = 200;

$configFile = getenv('WRAPPED_CONFIG') ?: __DIR__ . '_privado/config.php';
$config = is_file($configFile) ? require $configFile : null;
$secure = ($config['secure'] ?? true) === true;
define('COOKIE', $secure ? '__Host-wrapped' : 'wrapped');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function reply(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $message, int $status = 400): never
{
    reply(['error' => $message], $status);
}

function db(): PDO
{
    global $config;
    static $pdo = null;
    if ($pdo) {
        return $pdo;
    }
    $pdo = new PDO($config['dsn'], $config['db_user'] ?? null, $config['db_pass'] ?? null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $id = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? 'BIGINT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    foreach ([
        "CREATE TABLE IF NOT EXISTS wr_users (id $id, email VARCHAR(190) NOT NULL UNIQUE, name VARCHAR(60) NOT NULL DEFAULT '', created_at BIGINT NOT NULL)",
        'CREATE TABLE IF NOT EXISTS wr_codes (email VARCHAR(190) PRIMARY KEY, code_hash CHAR(64) NOT NULL, attempts INT NOT NULL DEFAULT 0, expires_at BIGINT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS wr_sessions (token_hash CHAR(64) PRIMARY KEY, user_id BIGINT NOT NULL, expires_at BIGINT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS wr_recaps (user_id BIGINT NOT NULL, year INT NOT NULL, stats TEXT NOT NULL, updated_at BIGINT NOT NULL, PRIMARY KEY (user_id, year))',
        'CREATE TABLE IF NOT EXISTS wr_hits (bucket CHAR(64) NOT NULL, at BIGINT NOT NULL)',
    ] as $sql) {
        $pdo->exec($sql);
    }
    return $pdo;
}
function run(string $sql, array $values = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($values);
    return $statement;
}

function keyed(string $value): string
{
    global $config;
    return hash_hmac('sha256', $value, $config['secret']);
}

/** Counts this attempt and tells whether the bucket is over its limit. Buckets are hashed, so no IP is stored. */
function limited(string $bucket, int $limit, int $seconds): bool
{
    $key = keyed($bucket);
    $since = time() - $seconds;
    $used = (int) run('SELECT COUNT(*) FROM wr_hits WHERE bucket = ? AND at > ?', [$key, $since])->fetchColumn();
    if ($used >= $limit) {
        return true;
    }
    run('INSERT INTO wr_hits (bucket, at) VALUES (?, ?)', [$key, time()]);
    return false;
}

function current_user(): ?array
{
    $token = $_COOKIE[COOKIE] ?? '';
    if (!is_string($token) || strlen($token) !== 64) {
        return null;
    }
    $row = run('SELECT u.id, u.email, u.name FROM wr_sessions s JOIN wr_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', [hash('sha256', $token), time()])->fetch();
    return $row ?: null;
}
function need_user(): array
{
    return current_user() ?? fail('Tu sesión terminó. Entra otra vez con tu correo.', 401);
}
function set_session_cookie(string $token, int $expires): void
{
    global $secure;
    setcookie(COOKIE, $token, ['expires' => $expires, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
}
function session_info(?array $user): array
{
    if (!$user) {
        return ['user' => null, 'recaps' => []];
    }
    $years = run('SELECT year FROM wr_recaps WHERE user_id = ? ORDER BY year DESC', [$user['id']])->fetchAll(PDO::FETCH_COLUMN);
    return ['user' => ['email' => $user['email'], 'name' => $user['name']], 'recaps' => array_map('intval', $years)];
}

/** Song excerpts live outside the public folder, only while someone watches their recap. */
function song_folder(): string
{
    global $configFile;
    $folder = dirname($configFile) . '/canciones';
    if (!is_dir($folder)) {
        mkdir($folder, 0700, true);
    }
    return $folder;
}
function song_path(mixed $key): string
{
    if (!is_string($key) || !preg_match('/^[0-9a-f]{32}$/D', $key)) {
        fail('Esa canción ya no está.', 404);
    }
    return song_folder() . "/$key.mp3";
}
/** Deletes the excerpts whose page never said goodbye. Returns how many are left. */
function sweep_songs(): int
{
    $left = 0;
    foreach (glob(song_folder() . '/*.mp3') ?: [] as $file) {
        if ((int) @filemtime($file) < time() - SONG_SECONDS) {
            @unlink($file);
        } else {
            $left++;
        }
    }
    return $left;
}
/** GET from Deezer only, over HTTPS, without redirects and with a size cap. */
function deezer(string $url, int $max): ?string
{
    $host = (string) parse_url($url, PHP_URL_HOST);
    if (!str_starts_with($url, 'https://') || ($host !== 'api.deezer.com' && !str_ends_with($host, '.dzcdn.net'))) {
        return null;
    }
    $body = '';
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_WRITEFUNCTION => function ($curl, string $chunk) use (&$body, $max): int {
            $body .= $chunk;
            return strlen($body) > $max ? 0 : strlen($chunk);
        },
    ]);
    $ok = curl_exec($curl) && curl_getinfo($curl, CURLINFO_RESPONSE_CODE) === 200;
    return $ok ? $body : null;
}

function send_code(string $email, string $code): bool
{
    global $config;
    $shown = substr($code, 0, 3) . ' ' . substr($code, 3);
    $minutes = CODE_MINUTES;
    $subject = "{$shown} es tu código";
    $text = "Tu código para entrar a My Scroll Wrapped es {$code}\n\nVale {$minutes} minutos y sirve una sola vez. Si no lo pediste, ignora este correo: nadie puede entrar sin el código.";
    $font = "Helvetica,Arial,sans-serif";
    $html = <<<HTML
<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{$subject}</title></head>
<body style="margin:0;background:#0b0912"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0912"><tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;font-family:{$font}">
<tr><td style="padding:0 4px 18px;font-size:17px;font-weight:bold;color:#ffffff">My Scroll Wrapped</td></tr>
<tr><td style="background:#ffffff;border-radius:20px;padding:32px 28px;color:#15121c">
<p style="margin:0;font-size:16px;line-height:24px">Escribe este código para entrar:</p>
<p style="margin:18px 0;padding:18px 0;background:#25f4ee;border-radius:14px;text-align:center;font-size:42px;line-height:46px;font-weight:bold;letter-spacing:6px;color:#0b0912">{$shown}</p>
<p style="margin:0;font-size:14px;line-height:21px;color:#5a5566">Vale {$minutes} minutos y sirve una sola vez. Si no lo pediste, ignora este correo: nadie puede entrar sin el código.</p>
</td></tr></table></td></tr></table></body></html>
HTML;
    if (($config['mail'] ?? 'send') === 'log') {
        file_put_contents($config['mail_log'], "$email $code\n", FILE_APPEND);
        return true;
    }
    $mark = 'wr_' . bin2hex(random_bytes(10));
    $part = fn(string $type, string $body) => "--{$mark}\r\nContent-Type: {$type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body));
    $from = $config['mail_from'];
    $headers = "From: My Scroll Wrapped <{$from}>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"{$mark}\"";
    return mail($email, '=?UTF-8?B?' . base64_encode($subject) . '?=', $part('text/plain', $text) . $part('text/html', $html) . "--{$mark}--", $headers, '-f' . $from);
}

function read_email(array $input): string
{
    $email = mb_strtolower(trim((string) ($input['email'] ?? '')));
    if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fail('Escribe un correo válido, como nombre@gmail.com.');
    }
    return $email;
}

function handle(string $method, string $route, array $input): never
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    switch ("$method $route") {
        case 'GET session':
            sweep_songs();
            reply(session_info(current_user()));

        case 'POST code':
            $email = read_email($input);
            if (random_int(1, 30) === 1) {
                run('DELETE FROM wr_hits WHERE at < ?', [time() - 86400]);
                run('DELETE FROM wr_codes WHERE expires_at < ?', [time()]);
                run('DELETE FROM wr_sessions WHERE expires_at < ?', [time()]);
            }
            if (limited("wait:$email", 1, 40)) {
                fail('Acabamos de enviarte un código. Espera unos segundos para pedir otro.', 429);
            }
            if (limited("mail:$email", 6, 3600) || limited("ip:$ip", 20, 3600) || limited('all', 400, 86400)) {
                fail('Se pidieron demasiados códigos. Prueba de nuevo más tarde.', 429);
            }
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            run('DELETE FROM wr_codes WHERE email = ?', [$email]);
            run('INSERT INTO wr_codes (email, code_hash, expires_at) VALUES (?, ?, ?)', [$email, keyed("$email:$code"), time() + CODE_MINUTES * 60]);
            if (!send_code($email, $code)) {
                error_log('[wrapped] mail() failed');
                fail('No pudimos enviar el correo. Prueba de nuevo en un minuto.', 502);
            }
            reply(['ok' => true]);

        case 'POST verify':
            $email = read_email($input);
            $code = preg_replace('/\D/', '', (string) ($input['code'] ?? ''));
            if (limited("try:$ip", 40, 3600)) {
                fail('Demasiados intentos. Prueba de nuevo más tarde.', 429);
            }
            // The attempt is spent before comparing, so parallel guesses cannot go over the limit.
            $spent = run('UPDATE wr_codes SET attempts = attempts + 1 WHERE email = ? AND expires_at > ? AND attempts < ?', [$email, time(), CODE_ATTEMPTS])->rowCount();
            if (!$spent) {
                fail('Ese código venció. Pide uno nuevo.', 410);
            }
            $hash = keyed("$email:$code");
            if (!run('DELETE FROM wr_codes WHERE email = ? AND code_hash = ?', [$email, $hash])->rowCount()) {
                fail('El código no coincide. Revisa los 6 números del último correo.');
            }
            $user = run('SELECT id, email, name FROM wr_users WHERE email = ?', [$email])->fetch();
            $new = !$user;
            if ($new) {
                run('INSERT INTO wr_users (email, created_at) VALUES (?, ?)', [$email, time()]);
                $user = ['id' => (int) db()->lastInsertId(), 'email' => $email, 'name' => ''];
            }
            $token = bin2hex(random_bytes(32));
            $expires = time() + SESSION_DAYS * 86400;
            run('INSERT INTO wr_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [hash('sha256', $token), $user['id'], $expires]);
            set_session_cookie($token, $expires);
            reply(session_info($user) + ['isNew' => $new]);

        case 'POST name':
            $user = need_user();
            $name = mb_substr(trim(preg_replace('/[\p{C}\s]+/u', ' ', (string) ($input['name'] ?? '')) ?? ''), 0, 60);
            run('UPDATE wr_users SET name = ? WHERE id = ?', [$name, $user['id']]);
            reply(session_info(['name' => $name] + $user));

        case 'POST logout':
            run('DELETE FROM wr_sessions WHERE token_hash = ?', [hash('sha256', (string) ($_COOKIE[COOKIE] ?? ''))]);
            set_session_cookie('', 1);
            reply(session_info(null));

        case 'GET recap':
            $user = need_user();
            $stats = run('SELECT stats FROM wr_recaps WHERE user_id = ? AND year = ?', [$user['id'], (int) ($_GET['year'] ?? 0)])->fetchColumn();
            $stats === false ? fail('Ese resumen ya no está guardado.', 404) : reply(['stats' => json_decode($stats, true)]);

        case 'POST recap':
            $user = need_user();
            $stats = $input['stats'] ?? null;
            $year = is_array($stats) ? (int) ($stats['year'] ?? 0) : 0;
            $json = json_encode($stats, JSON_UNESCAPED_UNICODE);
            if ($year < 2016 || $year > (int) gmdate('Y') + 1 || !$json || strlen($json) > MAX_RECAP_BYTES) {
                fail('No pudimos guardar este resumen.');
            }
            db()->beginTransaction();
            run('DELETE FROM wr_recaps WHERE user_id = ? AND year = ?', [$user['id'], $year]);
            run('INSERT INTO wr_recaps (user_id, year, stats, updated_at) VALUES (?, ?, ?, ?)', [$user['id'], $year, $json, time()]);
            db()->commit();
            reply(session_info($user));

        case 'GET song-search':
            $q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 80);
            if ($q === '') {
                fail('Escribe el nombre de una canción o de un artista.');
            }
            if (limited("search:$ip", 60, 600)) {
                fail('Hiciste muchas búsquedas seguidas. Espera unos minutos.', 429);
            }
            $found = json_decode(deezer('https://api.deezer.com/search?limit=15&q=' . rawurlencode($q), 400000) ?? '', true);
            if (!is_array($found['data'] ?? null)) {
                fail('El buscador de canciones no respondió. Prueba de nuevo en un momento.', 502);
            }
            $songs = [];
            foreach ($found['data'] as $track) {
                if (!empty($track['preview']) && count($songs) < 8) {
                    $songs[] = ['id' => (int) $track['id'], 'title' => (string) $track['title'], 'artist' => (string) ($track['artist']['name'] ?? ''), 'cover' => (string) ($track['album']['cover_medium'] ?? '')];
                }
            }
            reply(['songs' => $songs]);

        case 'POST song':
            if (limited("song:$ip", 40, 3600)) {
                fail('Elegiste muchas canciones seguidas. Espera un rato.', 429);
            }
            if (random_int(1, 30) === 1) {
                run('DELETE FROM wr_hits WHERE at < ?', [time() - 86400]);
            }
            if (sweep_songs() >= MAX_SONGS) {
                fail('Hay mucha gente poniendo canciones ahora. Prueba en unos minutos.', 503);
            }
            // The preview address expires, so it is asked for again here instead of trusting one from the browser.
            $track = json_decode(deezer('https://api.deezer.com/track/' . (int) ($input['id'] ?? 0), 200000) ?? '', true);
            $audio = empty($track['preview']) ? null : deezer((string) $track['preview'], MAX_SONG_BYTES);
            if (!$audio || !(str_starts_with($audio, 'ID3') || (ord($audio[0]) === 0xFF && (ord($audio[1] ?? '') & 0xE0) === 0xE0))) {
                fail('Esa canción no se pudo descargar. Prueba con otra versión.', 502);
            }
            $key = bin2hex(random_bytes(16));
            if (file_put_contents(song_path($key), $audio) !== strlen($audio)) {
                @unlink(song_path($key));
                throw new RuntimeException('song not written');
            }
            reply(['key' => $key]);

        case 'GET song':
            $file = song_path($_GET['key'] ?? null);
            if (!is_file($file)) {
                fail('Esa canción ya no está.', 404);
            }
            header('Content-Type: audio/mpeg');
            header('Content-Length: ' . filesize($file));
            readfile($file);
            exit;

        case 'POST song-end':
            @unlink(song_path($input['key'] ?? null));
            reply(['ok' => true]);

        case 'POST delete-account':
            $user = need_user();
            db()->beginTransaction();
            run('DELETE FROM wr_recaps WHERE user_id = ?', [$user['id']]);
            run('DELETE FROM wr_sessions WHERE user_id = ?', [$user['id']]);
            run('DELETE FROM wr_codes WHERE email = ?', [$user['email']]);
            run('DELETE FROM wr_users WHERE id = ?', [$user['id']]);
            db()->commit();
            set_session_cookie('', 1);
            reply(session_info(null));
    }
    fail('No existe.', 404);
}

if (!$config) {
    fail('Falta configurar el servidor.', 503);
}
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$input = [];
if ($method === 'POST') {
    // Other zerosolutions.cl subdomains count as same-site for cookies, so the exact origin is checked too.
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $config['origin'] || !str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        fail('Solicitud no permitida.', 403);
    }
    $body = file_get_contents('php://input', false, null, 0, MAX_RECAP_BYTES * 2);
    $input = json_decode($body ?: '{}', true);
    if (!is_array($input)) {
        fail('Solicitud no válida.');
    }
}
try {
    handle($method, (string) ($_GET['route'] ?? ''), $input);
} catch (Throwable $error) {
    error_log('[wrapped] ' . $error->getMessage());
    fail('Algo falló de nuestro lado. Prueba de nuevo.', 500);
}
