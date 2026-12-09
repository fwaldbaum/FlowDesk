<?php
declare(strict_types=1);

const GRACE_MS = 2500;      // late gifts still count while the clock shows 0
const TIE_EXTRA_MS = 30000;
const TIE_MAX = 5;

function latest_auction(int $userId, bool $lock = false): array
{
    $sql = 'SELECT * FROM st_auctions WHERE user_id = ? ORDER BY id DESC LIMIT 1' . ($lock ? ' FOR UPDATE' : '');
    $a = q($sql, [$userId])->fetch();
    if (!$a) {
        q('INSERT INTO st_auctions (user_id, title) VALUES (?, ?)', [$userId, 'Premio de la subasta']);
        $a = q($sql, [$userId])->fetch();
    }
    return $a;
}

function top_bidders(int $auctionId, int $limit = 2): array
{
    return q('SELECT * FROM st_bidders WHERE auction_id = ? AND coins > 0 ORDER BY coins DESC, last_bid_at ASC, id ASC LIMIT ' . $limit, [$auctionId])->fetchAll();
}

/** Applies the clock: closes the round, or starts tie overtime. Mutates $a, returns true if changed. */
function tick(array &$a): bool
{
    if ($a['status'] !== 'running') {
        return false;
    }
    $now = now_ms();
    if ($now < (int) $a['ends_at'] + GRACE_MS) {
        return false;
    }
    $top = top_bidders((int) $a['id']);
    $first = $top[0] ?? null;
    $second = $top[1] ?? null;
    $valid = $first && (int) $first['coins'] >= max(1, (int) $a['min_bid']);
    $tied = $valid && $second && (int) $second['coins'] === (int) $first['coins'];

    if ($tied && (int) $a['tie_overtime'] === 1 && (int) $a['tie_used'] < TIE_MAX) {
        $a['ends_at'] = $now + TIE_EXTRA_MS;
        $a['tie_used'] = (int) $a['tie_used'] + 1;
        return true;
    }
    $a['status'] = 'ended';
    $a['remaining_ms'] = 0;
    decide($a);
    return true;
}

/** Sets result/winner of an ended round from the current totals. */
function decide(array &$a): void
{
    $top = top_bidders((int) $a['id']);
    $first = $top[0] ?? null;
    $second = $top[1] ?? null;
    $a['winner_id'] = null;
    if (!$first || (int) $first['coins'] < max(1, (int) $a['min_bid'])) {
        $a['result'] = 'none';
    } elseif ($second && (int) $second['coins'] === (int) $first['coins']) {
        $a['result'] = 'tie';
    } else {
        $a['result'] = 'winner';
        $a['winner_id'] = (int) $first['id'];
    }
}

function save_auction(array $a): void
{
    q('UPDATE st_auctions SET title = ?, status = ?, duration_ms = ?, ends_at = ?, remaining_ms = ?, min_bid = ?,
        snipe_window = ?, snipe_max = ?, snipe_used = ?, tie_overtime = ?, tie_used = ?, result = ?, winner_id = ?,
        version = version + 1 WHERE id = ?', [
        $a['title'], $a['status'], (int) $a['duration_ms'], $a['ends_at'] === null ? null : (int) $a['ends_at'],
        (int) $a['remaining_ms'], (int) $a['min_bid'], (int) $a['snipe_window'], (int) $a['snipe_max'],
        (int) $a['snipe_used'], (int) $a['tie_overtime'], (int) $a['tie_used'], $a['result'],
        $a['winner_id'] === null ? null : (int) $a['winner_id'], (int) $a['id'],
    ]);
}

/**
 * Runs $fn inside a transaction with the user's current auction locked.
 * $fn receives the auction by reference and returns true when it changed it.
 */
function with_auction(int $userId, callable $fn)
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $a = latest_auction($userId, true);
        $changed = tick($a);
        $result = $fn($a);
        if ($changed || $result !== false) {
            save_auction($a);
        }
        $pdo->commit();
        return $result;
    } catch (Throwable $ex) {
        $pdo->rollBack();
        throw $ex;
    }
}

/** Read path used by polling: only takes a write lock when the clock needs closing. */
function refresh_auction(int $userId): array
{
    $a = latest_auction($userId);
    if ($a['status'] === 'running' && now_ms() >= (int) $a['ends_at'] + GRACE_MS) {
        with_auction($userId, fn () => false);
        $a = latest_auction($userId);
    }
    return $a;
}

function remaining_of(array $a): int
{
    if ($a['status'] === 'running') {
        return max(0, (int) $a['ends_at'] - now_ms());
    }
    return max(0, (int) $a['remaining_ms']);
}

function auction_state(array $a, bool $owner): array
{
    $limit = $owner ? 200 : 10;
    $rows = q('SELECT id, name, avatar, coins, manual FROM st_bidders WHERE auction_id = ?
               ORDER BY coins DESC, last_bid_at ASC, id ASC LIMIT ' . $limit, [(int) $a['id']])->fetchAll();
    $bidders = array_map(function ($b) use ($owner) {
        $out = ['id' => (int) $b['id'], 'name' => $b['name'], 'avatar' => $b['avatar'], 'coins' => (int) $b['coins']];
        if ($owner) {
            $out['manual'] = (bool) $b['manual'];
        }
        return $out;
    }, $rows);
    $total = (int) q('SELECT COALESCE(SUM(coins), 0) FROM st_bidders WHERE auction_id = ? AND coins > 0', [(int) $a['id']])->fetchColumn();
    $winner = null;
    if ($a['winner_id']) {
        $w = q('SELECT id, name, avatar, coins FROM st_bidders WHERE id = ?', [(int) $a['winner_id']])->fetch();
        if ($w) {
            $winner = ['id' => (int) $w['id'], 'name' => $w['name'], 'avatar' => $w['avatar'], 'coins' => (int) $w['coins']];
        }
    }
    $now = now_ms();
    $state = [
        'id' => (int) $a['id'],
        'version' => (int) $a['version'],
        'title' => $a['title'],
        'status' => $a['status'],
        'closing' => $a['status'] === 'running' && $now >= (int) $a['ends_at'],
        'ends_at' => $a['ends_at'] === null ? null : (int) $a['ends_at'],
        'remaining_ms' => remaining_of($a),
        'duration_ms' => (int) $a['duration_ms'],
        'server_now' => $now,
        'min_bid' => (int) $a['min_bid'],
        'snipe_window' => (int) $a['snipe_window'],
        'snipe_max' => (int) $a['snipe_max'],
        'snipe_left' => max(0, (int) $a['snipe_max'] - (int) $a['snipe_used']),
        'tie_overtime' => (bool) $a['tie_overtime'],
        'tie_used' => (int) $a['tie_used'],
        'result' => $a['result'],
        'winner' => $winner,
        'total' => $total,
        'bidders' => $bidders,
    ];
    if ($owner) {
        $state['recent'] = array_map(fn ($g) => [
            'name' => $g['name'], 'coins' => (int) $g['coins'], 'gift' => $g['gift_name'], 'source' => $g['source'],
            'at' => $g['created_at'],
        ], q('SELECT g.coins, g.gift_name, g.source, g.created_at, b.name FROM st_gifts g JOIN st_bidders b ON b.id = g.bidder_id
              WHERE g.auction_id = ? ORDER BY g.id DESC LIMIT 20', [(int) $a['id']])->fetchAll());
    }
    return $state;
}

function clean_name(string $s, int $max = 60): string
{
    $s = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '');
    return mb_substr($s, 0, $max);
}

function clean_avatar(string $url): string
{
    $url = trim($url);
    if ($url === '' || !preg_match('#^https://#i', $url) || strlen($url) > 500) {
        return '';
    }
    return $url;
}

/**
 * Records a gift. A gift is identified by $key; for streaks the same key arrives several times
 * with a growing coin count, so only the increase is added.
 * Returns 'added' | 'duplicate' | 'closed'.
 */
function record_gift(int $userId, array $g, string $source): string
{
    return with_auction($userId, function (array &$a) use ($g, $source) {
        $now = now_ms();
        $open = $a['status'] === 'paused' || ($a['status'] === 'running' && $now < (int) $a['ends_at'] + GRACE_MS);
        if (!$open) {
            return false;
        }
        $aid = (int) $a['id'];
        $coins = max(0, min(10000000, (int) $g['coins']));
        if ($coins <= 0) {
            return false;
        }
        $extId = substr((string) $g['uid'], 0, 80);
        $name = clean_name((string) $g['name']) ?: $extId;
        $avatar = clean_avatar((string) ($g['avatar'] ?? ''));

        $bidder = q('SELECT * FROM st_bidders WHERE auction_id = ? AND ext_id = ? FOR UPDATE', [$aid, $extId])->fetch();
        if (!$bidder) {
            q('INSERT INTO st_bidders (auction_id, ext_id, name, avatar, coins, manual, last_bid_at) VALUES (?, ?, ?, ?, 0, 0, ?)',
                [$aid, $extId, $name, $avatar, $now]);
            $bidder = q('SELECT * FROM st_bidders WHERE auction_id = ? AND ext_id = ?', [$aid, $extId])->fetch();
        }
        $key = substr((string) $g['key'], 0, 160);
        $prev = q('SELECT id, coins FROM st_gifts WHERE auction_id = ? AND event_key = ? FOR UPDATE', [$aid, $key])->fetch();
        $delta = $prev ? $coins - (int) $prev['coins'] : $coins;
        if ($delta <= 0) {
            return 'duplicate';
        }
        if ($prev) {
            q('UPDATE st_gifts SET coins = ? WHERE id = ?', [$coins, (int) $prev['id']]);
        } else {
            q('INSERT INTO st_gifts (auction_id, event_key, bidder_id, coins, gift_name, source) VALUES (?, ?, ?, ?, ?, ?)',
                [$aid, $key, (int) $bidder['id'], $coins, clean_name((string) ($g['gift'] ?? ''), 80), $source]);
        }
        q('UPDATE st_bidders SET coins = coins + ?, last_bid_at = ?, name = ?, avatar = IF(? = "", avatar, ?) WHERE id = ?',
            [$delta, $now, $name, $avatar, $avatar, (int) $bidder['id']]);

        // Anti-snipe: a gift in the final seconds pushes the clock back up to the window.
        if ($a['status'] === 'running' && (int) $a['snipe_window'] > 0 && (int) $a['snipe_used'] < (int) $a['snipe_max']) {
            $window = (int) $a['snipe_window'] * 1000;
            if ((int) $a['ends_at'] - $now < $window) {
                $a['ends_at'] = $now + $window;
                $a['snipe_used'] = (int) $a['snipe_used'] + 1;
            }
        }
        return 'added';
    }) ?: 'closed';
}

function new_round(int $userId): void
{
    $a = latest_auction($userId);
    q('INSERT INTO st_auctions (user_id, title, duration_ms, remaining_ms, min_bid, snipe_window, snipe_max, tie_overtime)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
        $userId, $a['title'], (int) $a['duration_ms'], (int) $a['duration_ms'], (int) $a['min_bid'],
        (int) $a['snipe_window'], (int) $a['snipe_max'], (int) $a['tie_overtime'],
    ]);
    // Keep only the last 30 rounds per user.
    $old = q('SELECT id FROM st_auctions WHERE user_id = ? ORDER BY id DESC LIMIT 1000 OFFSET 30', [$userId])->fetchAll(PDO::FETCH_COLUMN);
    if ($old) {
        $in = implode(',', array_map('intval', $old));
        db()->exec("DELETE FROM st_gifts WHERE auction_id IN ($in)");
        db()->exec("DELETE FROM st_bidders WHERE auction_id IN ($in)");
        db()->exec("DELETE FROM st_auctions WHERE id IN ($in)");
    }
}

/** Owner commands from the control panel (any of their devices). */
function run_command(int $userId, string $cmd, array $in): array
{
    if ($cmd === 'new_round') {
        new_round($userId);
        return ['ok' => true];
    }
    $error = null;
    with_auction($userId, function (array &$a) use ($cmd, $in, &$error) {
        $now = now_ms();
        $aid = (int) $a['id'];
        switch ($cmd) {
            case 'start':
                if ($a['status'] !== 'idle') {
                    $error = 'La subasta ya comenzó. Usa «Nueva ronda» para empezar otra.';
                    return false;
                }
                $a['status'] = 'running';
                $a['ends_at'] = $now + max(1000, (int) $a['remaining_ms']);
                return true;
            case 'pause':
                if ($a['status'] !== 'running') {
                    return false;
                }
                $a['remaining_ms'] = max(1000, (int) $a['ends_at'] - $now);
                $a['status'] = 'paused';
                $a['ends_at'] = null;
                return true;
            case 'resume':
                if ($a['status'] !== 'paused') {
                    return false;
                }
                $a['status'] = 'running';
                $a['ends_at'] = $now + max(1000, (int) $a['remaining_ms']);
                return true;
            case 'finish':
                if ($a['status'] !== 'running' && $a['status'] !== 'paused') {
                    return false;
                }
                $a['status'] = 'ended';
                $a['ends_at'] = null;
                $a['remaining_ms'] = 0;
                decide($a);
                return true;
            case 'add_time':
                $ms = (int) round(((float) ($in['seconds'] ?? 0)) * 1000);
                if ($ms === 0 || abs($ms) > 3600000) {
                    $error = 'Cantidad de tiempo no válida.';
                    return false;
                }
                if ($a['status'] === 'running') {
                    $a['ends_at'] = max($now + 1000, (int) $a['ends_at'] + $ms);
                } elseif ($a['status'] === 'ended') {
                    if ($ms < 0) {
                        return false;
                    }
                    $a['status'] = 'running';
                    $a['ends_at'] = $now + $ms;
                    $a['result'] = null;
                    $a['winner_id'] = null;
                } else {
                    $a['remaining_ms'] = max(1000, min(86400000, (int) $a['remaining_ms'] + $ms));
                }
                return true;
            case 'settings':
                if (isset($in['title'])) {
                    $a['title'] = clean_name((string) $in['title'], 120);
                }
                if (isset($in['duration']) && $a['status'] === 'idle') {
                    $d = max(5, min(86400, (int) $in['duration'])) * 1000;
                    $a['duration_ms'] = $d;
                    $a['remaining_ms'] = $d;
                }
                if (isset($in['min_bid'])) {
                    $a['min_bid'] = max(0, min(10000000, (int) $in['min_bid']));
                }
                if (isset($in['snipe_window'])) {
                    $a['snipe_window'] = max(0, min(300, (int) $in['snipe_window']));
                }
                if (isset($in['snipe_max'])) {
                    $a['snipe_max'] = max(0, min(50, (int) $in['snipe_max']));
                }
                if (isset($in['tie_overtime'])) {
                    $a['tie_overtime'] = $in['tie_overtime'] ? 1 : 0;
                }
                return true;
            case 'bidder_add':
                $name = clean_name((string) ($in['name'] ?? ''));
                $coins = (int) ($in['coins'] ?? 0);
                if ($name === '' || $coins < 1 || $coins > 10000000) {
                    $error = 'Escribe un nombre y una cantidad de monedas mayor que 0.';
                    return false;
                }
                $existing = q('SELECT id FROM st_bidders WHERE auction_id = ? AND LOWER(name) = LOWER(?) LIMIT 1', [$aid, $name])->fetchColumn();
                if ($existing) {
                    q('UPDATE st_bidders SET coins = coins + ?, last_bid_at = ? WHERE id = ?', [$coins, $now, (int) $existing]);
                    $bid = (int) $existing;
                } else {
                    q('INSERT INTO st_bidders (auction_id, ext_id, name, avatar, coins, manual, last_bid_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
                        [$aid, 'manual:' . rand_key(12), $name, clean_avatar((string) ($in['avatar'] ?? '')), $coins, $now]);
                    $bid = (int) db()->lastInsertId();
                }
                q('INSERT INTO st_gifts (auction_id, event_key, bidder_id, coins, gift_name, source) VALUES (?, ?, ?, ?, ?, ?)',
                    [$aid, 'manual:' . rand_key(16), $bid, $coins, 'Agregado a mano', 'manual']);
                return true;
            case 'bidder_set':
                $id = (int) ($in['id'] ?? 0);
                $coins = max(0, min(10000000, (int) ($in['coins'] ?? 0)));
                $b = q('SELECT id, coins FROM st_bidders WHERE id = ? AND auction_id = ?', [$id, $aid])->fetch();
                if (!$b) {
                    $error = 'Ese participante ya no está en esta ronda.';
                    return false;
                }
                q('UPDATE st_bidders SET coins = ? WHERE id = ?', [$coins, $id]);
                return true;
            case 'bidder_remove':
                $id = (int) ($in['id'] ?? 0);
                q('DELETE FROM st_gifts WHERE auction_id = ? AND bidder_id = ?', [$aid, $id]);
                q('DELETE FROM st_bidders WHERE id = ? AND auction_id = ?', [$id, $aid]);
                return true;
        }
        $error = 'Acción desconocida.';
        return false;
    });
    if (!$error && in_array($cmd, ['bidder_add', 'bidder_set', 'bidder_remove'], true)) {
        with_auction($userId, function (array &$a) {
            if ($a['status'] !== 'ended') {
                return false;
            }
            decide($a);
            return true;
        });
    }
    return $error ? ['ok' => false, 'error' => $error] : ['ok' => true];
}
