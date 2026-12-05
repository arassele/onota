#!/usr/bin/env bash
# Baut eine Wegwerf-Instanz (SQLite, synthetische Konfiguration) und startet den PHP-Testserver.
# Aufruf aus dem Repository-Hauptordner:  entwickler/ci/setup-instance.sh <Zielordner> [Port]
# Danach: node entwickler/ci/seed.cjs   (legt Konten und Beispielnotizen an)
set -euo pipefail
D="$(realpath -m "${1:?Zielordner fehlt}")"; P="${2:-8790}"
pkill -f "php -S 127.0.0.1:$P" 2>/dev/null || true
rm -rf "$D"; mkdir -p "$D/storage"
cp -r app public "$D/"
cp entwickler/install-1.0.php "$D/public/install.php"
cp entwickler/paket3/lp-fixture.html "$D/public/lp-fixture.html"
cat > "$D/config.php" <<PHP
<?php return [
 'link_preview_allow_private'=>true,
 'base_url'=>'http://127.0.0.1:$P',
 'mail_from'=>'notes@example.test',
 'storage'=>'$D/storage',
 'db'=>['dsn'=>'sqlite:$D/storage/db.sqlite','user'=>null,'password'=>null],
 'install_key'=>'ci-install-key-0123456789abcdef0123456789',
 'cron_key'=>'abababababababababababababababababababababababababababababababab',
 'max_upload_bytes'=>10485760,
];
PHP
cd "$D"
ONOTA_TEST_ALLOW_PRIVATE=1 PHP_CLI_SERVER_WORKERS=6 nohup php -S "127.0.0.1:$P" -t public >"$D/server.log" 2>&1 &
for i in $(seq 1 40); do curl -fs -o /dev/null "http://127.0.0.1:$P/api.php?action=me" && { echo "Server läuft auf Port $P"; exit 0; }; sleep 0.25; done
echo "Server startet nicht"; cat "$D/server.log"; exit 1
