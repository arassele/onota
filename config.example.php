<?php
// Onota - private configuration. Copy to config.php next to app/ and public/ (never inside public/).
// config.php contains credentials: do not commit it and do not upload it to public/.
return [
    'base_url' => 'https://notes.example.com',           // HTTPS address without trailing slash
    'mail_from' => 'notes@example.com',                   // sender for password-reset mails
    'db' => [
        'dsn' => 'mysql:host=localhost;dbname=onota;charset=utf8mb4',   // or 'sqlite:/path/to/db.sqlite' for development
        'user' => 'db-user',
        'password' => 'db-password',
    ],
    'install_key' => 'REPLACE-WITH-AT-LEAST-32-RANDOM-CHARACTERS',      // used once by install.php
    'cron_key' => 'REPLACE-WITH-AT-LEAST-32-RANDOM-CHARACTERS',         // protects cron.php
    'storage' => __DIR__ . '/storage',                                  // writable, not publicly reachable
    'max_upload_bytes' => 10 * 1024 * 1024,
    // Optional: mailboxes set up by the administrator. Users can also add their own in Settings.
    'mailboxes' => [
        // [
        //     'owner_email' => 'you@example.com',   // must match the Onota login address
        //     'host' => 'imap.example.com',
        //     'username' => 'notes@example.com',
        //     'password' => 'mailbox-password',
        //     'allowed_from' => [],
        // ],
    ],
    // Optional Google sign-in, see GOOGLE_LOGIN_EINRICHTEN.md
    // 'google_login' => ['enabled' => true, 'client_id' => '...', 'client_secret' => '...'],
];
