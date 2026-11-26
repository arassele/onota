<?php
declare(strict_types=1);

/** Empty list intentionally means any sender, still requiring the personal subject code. */
function normalize_sender_addresses(string $input): array {
    if (strlen($input) > 6000) throw new RuntimeException('Please enter at most 20 email addresses.');
    $items = preg_split('/[\s,;]+/u', trim($input), -1, PREG_SPLIT_NO_EMPTY);
    if ($items === false) throw new RuntimeException('The addresses contain invalid characters.');
    $addresses = [];
    foreach ($items as $item) {
        $email = strtolower(trim($item));
        if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('Please enter only valid email addresses without display names.');
        }
        if (!in_array($email, $addresses, true)) $addresses[] = $email;
    }
    if (count($addresses) > 20) throw new RuntimeException('At most 20 sender addresses are possible.');
    return $addresses;
}

function ensure_sender_settings_table(): void {
    $suffix = db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
        ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
    db()->exec('CREATE TABLE IF NOT EXISTS mail_sender_settings (
        user_id INTEGER PRIMARY KEY,
        allowed_from TEXT NOT NULL,
        updated_at VARCHAR(30) NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )' . $suffix);
}

/** null means not configured yet: preserve each mailbox's previous config.php rule. */
function saved_sender_addresses(int $userId): ?array {
    try {
        $row = sql('SELECT allowed_from FROM mail_sender_settings WHERE user_id=?', [$userId])->fetch();
    } catch (PDOException $e) {
        $missing = $e->getCode() === '42S02'
            || (db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
                && str_contains($e->getMessage(), 'no such table: mail_sender_settings'));
        if ($missing) return null;
        throw $e;
    }
    if (!$row) return null;
    $addresses = json_decode($row['allowed_from'], true);
    if (!is_array($addresses) || !array_is_list($addresses)) throw new RuntimeException('The saved sender list is invalid. Please save again.');
    foreach ($addresses as $email) {
        if (!is_string($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) throw new RuntimeException('The saved sender list is invalid. Please save again.');
    }
    return $addresses;
}

function effective_sender_addresses(int $userId, array $mailbox): array {
    $saved = saved_sender_addresses($userId);
    if ($saved !== null) return $saved;
    return array_values(array_unique(array_map(fn($s) => strtolower(trim($s)), $mailbox['allowed_from'] ?? [])));
}

function sender_is_allowed(string $sender, array $allowed): bool {
    return !$allowed || in_array(strtolower(trim($sender)), $allowed, true);
}

function save_sender_addresses(int $userId, string $input): array {
    $addresses = normalize_sender_addresses($input); // Validate before any mutation.
    ensure_sender_settings_table();
    $args = [$userId, json_encode($addresses, JSON_THROW_ON_ERROR), date('c')];
    if (db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
        sql('INSERT INTO mail_sender_settings(user_id,allowed_from,updated_at) VALUES(?,?,?)
             ON DUPLICATE KEY UPDATE allowed_from=VALUES(allowed_from),updated_at=VALUES(updated_at)', $args);
    } else {
        sql('INSERT INTO mail_sender_settings(user_id,allowed_from,updated_at) VALUES(?,?,?)
             ON CONFLICT(user_id) DO UPDATE SET allowed_from=excluded.allowed_from,updated_at=excluded.updated_at', $args);
    }
    return $addresses;
}

function sender_settings_view(array $user): array {
    $saved = saved_sender_addresses((int)$user['id']);
    $mailboxes = array_values(array_filter(config()['mailboxes'] ?? [],
        fn($m) => strtolower(trim($m['owner_email'] ?? '')) === strtolower($user['email'])));
    $fallback = []; $unrestricted = false;
    foreach ($mailboxes as $m) {
        $list = array_map(fn($s) => strtolower(trim($s)), $m['allowed_from'] ?? []);
        if (!$list) $unrestricted = true;
        $fallback = array_merge($fallback, $list);
    }
    return [
        'addresses' => $saved ?? ($unrestricted ? [] : array_values(array_unique($fallback))),
        'source' => $saved === null ? 'config' : 'settings',
        'mailbox_count' => count($mailboxes),
        'login_email' => $user['email'],
        'max_addresses' => 20,
    ];
}
