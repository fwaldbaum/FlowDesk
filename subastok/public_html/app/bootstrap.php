<?php
declare(strict_types=1);

const ST_VERSION = '1.0.0';
const ST_SCHEMA = 1;

date_default_timezone_set('America/Santiago');

function cfg(string $key, $default = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        $cfg = is_file($file) ? require $file : [];
    }
    return $cfg[$key] ?? $default;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . cfg('db_host', 'localhost') . ';dbname=' . cfg('db_name') . ';charset=utf8mb4';
        $pdo = new PDO($dsn, cfg('db_user'), cfg('db_pass'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        migrate($pdo);
    }
    return $pdo;
}

function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

function migrate(PDO $pdo): void
{
    $flag = __DIR__ . '/.schema-' . ST_SCHEMA;
    if (is_file($flag)) {
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(190) NOT NULL UNIQUE,
        name VARCHAR(80) NOT NULL DEFAULT '',
        pass_hash VARCHAR(255) NOT NULL,
        tiktok_user VARCHAR(64) NOT NULL DEFAULT '',
        euler_key VARCHAR(255) NOT NULL DEFAULT '',
        overlay_key CHAR(24) NOT NULL UNIQUE,
        hook_key CHAR(24) NOT NULL UNIQUE,
        theme VARCHAR(20) NOT NULL DEFAULT 'neon',
        connector_in_overlay TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_sessions (
        token_hash CHAR(64) PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        user_agent VARCHAR(190) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        KEY (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_auctions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        title VARCHAR(120) NOT NULL DEFAULT '',
        status VARCHAR(10) NOT NULL DEFAULT 'idle',
        duration_ms INT UNSIGNED NOT NULL DEFAULT 60000,
        ends_at BIGINT NULL,
        remaining_ms INT NOT NULL DEFAULT 60000,
        min_bid INT UNSIGNED NOT NULL DEFAULT 0,
        snipe_window INT UNSIGNED NOT NULL DEFAULT 10,
        snipe_max INT UNSIGNED NOT NULL DEFAULT 3,
        snipe_used INT UNSIGNED NOT NULL DEFAULT 0,
        tie_overtime TINYINT(1) NOT NULL DEFAULT 1,
        tie_used INT UNSIGNED NOT NULL DEFAULT 0,
        result VARCHAR(10) NULL,
        winner_id INT UNSIGNED NULL,
        version INT UNSIGNED NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY (user_id, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_bidders (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        auction_id INT UNSIGNED NOT NULL,
        ext_id VARCHAR(80) NOT NULL,
        name VARCHAR(80) NOT NULL,
        avatar VARCHAR(500) NOT NULL DEFAULT '',
        coins INT NOT NULL DEFAULT 0,
        manual TINYINT(1) NOT NULL DEFAULT 0,
        last_bid_at BIGINT NOT NULL DEFAULT 0,
        UNIQUE KEY (auction_id, ext_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_gifts (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        auction_id INT UNSIGNED NOT NULL,
        event_key VARCHAR(160) NOT NULL,
        bidder_id INT UNSIGNED NOT NULL,
        coins INT NOT NULL,
        gift_name VARCHAR(80) NOT NULL DEFAULT '',
        source VARCHAR(10) NOT NULL DEFAULT 'live',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY (auction_id, event_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS st_attempts (
        k VARCHAR(120) PRIMARY KEY,
        hits INT UNSIGNED NOT NULL,
        window_start INT UNSIGNED NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    @file_put_contents($flag, date('c'));
}

function now_ms(): int
{
    return (int) floor(microtime(true) * 1000);
}

function rand_key(int $len = 24): string
{
    $alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
    $out = '';
    for ($i = 0; $i < $len; $i++) {
        $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return $out;
}

function e($v): string
{
    return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
}

function base_url(): string
{
    $url = cfg('app_url');
    if ($url) {
        return rtrim($url, '/');
    }
    $https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    return ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
}

function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0'), 0, 45);
}

/** Simple DB-backed rate limit: returns false when over the limit. */
function rate_ok(string $key, int $max, int $window): bool
{
    $now = time();
    $row = q('SELECT hits, window_start FROM st_attempts WHERE k = ?', [$key])->fetch();
    if (!$row || $now - (int) $row['window_start'] > $window) {
        q('REPLACE INTO st_attempts (k, hits, window_start) VALUES (?, 1, ?)', [$key, $now]);
        return true;
    }
    if ((int) $row['hits'] >= $max) {
        return false;
    }
    q('UPDATE st_attempts SET hits = hits + 1 WHERE k = ?', [$key]);
    return true;
}

// ---------- Sessions ----------

const SESSION_COOKIE = 'st_session';
const SESSION_DAYS = 60;

function cookie_secure(): bool
{
    return str_starts_with(base_url(), 'https://');
}

function start_session(int $userId): void
{
    $token = bin2hex(random_bytes(32));
    q('INSERT INTO st_sessions (token_hash, user_id, user_agent, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ' . SESSION_DAYS . ' DAY))', [
        hash('sha256', $token), $userId, substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 190),
    ]);
    setcookie(SESSION_COOKIE, $token, [
        'expires' => time() + SESSION_DAYS * 86400,
        'path' => '/',
        'secure' => cookie_secure(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function end_session(): void
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if ($token !== '') {
        q('DELETE FROM st_sessions WHERE token_hash = ?', [hash('sha256', $token)]);
    }
    setcookie(SESSION_COOKIE, '', ['expires' => time() - 3600, 'path' => '/', 'secure' => cookie_secure(), 'httponly' => true, 'samesite' => 'Lax']);
}

function current_user(): ?array
{
    static $user = false;
    if ($user !== false) {
        return $user;
    }
    $user = null;
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
        $row = q('SELECT u.* FROM st_sessions s JOIN st_users u ON u.id = s.user_id
                  WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()', [hash('sha256', $token)])->fetch();
        $user = $row ?: null;
    }
    return $user;
}

function redirect(string $path): never
{
    header('Location: ' . $path);
    exit;
}

function csrf_token(): string
{
    $token = $_COOKIE['st_csrf'] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{32}$/', $token)) {
        $token = bin2hex(random_bytes(16));
        setcookie('st_csrf', $token, ['path' => '/', 'secure' => cookie_secure(), 'httponly' => true, 'samesite' => 'Lax']);
        $_COOKIE['st_csrf'] = $token;
    }
    return $token;
}

function csrf_ok(): bool
{
    $sent = $_POST['csrf'] ?? '';
    return is_string($sent) && $sent !== '' && hash_equals(csrf_token(), $sent);
}
