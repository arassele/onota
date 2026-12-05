<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/assets/wordmark-light.svg">
    <img src="public/assets/wordmark.svg" alt="Onota" width="260">
  </picture>
</p>

<p align="center"><strong>Big ideas have small beginnings.</strong></p>

<p align="center">
  <a href="https://ontax.it/onota/">Website</a> ·
  <a href="https://ontax.it/onota/onota-demo.html">Live demo</a> ·
  <a href="#installation">Installation</a> ·
  <a href="LICENSE">AGPL-3.0</a>
</p>

Onota is a quiet, self-hosted notebook app written in PHP and plain JavaScript. It keeps notes in Markdown, works in the browser and as an installable web app on your phone, and runs on ordinary shared hosting (PHP 8 with MySQL, or SQLite for development).

> **Try it without installing anything:** open the [live demo](https://ontax.it/onota/onota-demo.html) or read more on the [project website](https://ontax.it/onota/). The demo is a single file with English sample data, a login screen (any credentials work) and the real interface. Nothing is saved after you reload. You can also download [`demo/onota-demo.html`](demo/onota-demo.html) and open it offline.

## Features

**Writing**
- Block editor with Markdown shortcuts, a `/` menu, a selection toolbar and undo. Notes are stored as plain Markdown.
- Headings, bullet and numbered lists, to-do lists, quotes, code blocks, dividers and tables (kept as Markdown blocks).
- Images in text (paste, drag and drop, or `/image`), link cards for pasted web addresses, attachments (PDF, images, text).
- Google Keep style lists: tick items off and they move to the bottom (optional).
- Version history with compare and restore. Optional text recognition (OCR) in the browser.

**Organising**
- Notebooks with their own color (gray by default), rename and delete, drag a note onto a notebook to move it.
- Favorites, tags, saved searches, filters (source, attachment, reminder, to-dos, dates) and sort options.
- Reminders with a calendar, "today" counter and "mark as done".
- Dashboard that shows what needs attention first: due reminders, open to-dos, favorites, recent notes.
- Share a notebook with other users (read or edit), or a single note as text, Markdown file, system share sheet, or a copy sent to another user.

**Getting notes in**
- Chrome web clipper (`chrome-extension/`), including article and region capture.
- Obsidian two-way sync (`obsidian-plugin/`).
- Notes by email: connect a mailbox (IMAP) in the settings, send mail to it, and a cron job collects it. Works with a subject code or, optionally, without a code for your allowed senders (with SPF/DKIM verification).
- Optional Claude assistance with your own Anthropic API key.

**Interface**
- Light and dark theme, collapsible sidebar (icon rail), resizable list column, mobile layout with a bottom dock.
- Offline notes (service worker) and installable PWA.
- English interface, Google sign-in (optional), password reset by email.

## Repository layout

| Path | Purpose |
|---|---|
| `app/` | Server-side application logic (not publicly reachable) |
| `public/` | Web root: `index.php`, `api.php`, `cron.php`, front end in `assets/` |
| `chrome-extension/` | Chrome web clipper |
| `obsidian-plugin/` | Obsidian sync plugin |
| `entwickler/` | Tests and developer tools. **Do not upload to the web space** |
| `demo/` | Standalone demo page, built by `entwickler/demo/build-demo.py` |

The front end has no build step: plain CSS and JavaScript files loaded from `public/shell.html`.

## Requirements

- PHP 8.1 or newer with PDO (MySQL or SQLite), `openssl`, `mbstring`, `curl`
- Optional: the PHP `imap` extension (needed for notes by email)
- A MySQL database for production (SQLite works for local development)
- HTTPS for the public address

## Installation

1. Upload `app/` and `public/` to your web space and point the document root at `public/`.
2. Copy `config.example.php` to `config.php` next to `app/` and `public/` (never inside `public/`) and fill in your values. A minimal file:

   ```php
   <?php
   return [
       'base_url' => 'https://notes.example.com',
       'mail_from' => 'notes@example.com',            // sender for password-reset mails
       'db' => ['dsn' => 'mysql:host=localhost;dbname=onota;charset=utf8mb4', 'user' => '...', 'password' => '...'],
       'install_key' => 'long-random-string',         // used once by install.php (at least 32 characters)
       'cron_key' => 'long-random-string',            // protects cron.php
       'storage' => __DIR__ . '/storage',             // writable, not publicly reachable
       'max_upload_bytes' => 10 * 1024 * 1024,
   ];
   ```
3. Create the `storage/` folder (writable by PHP).
4. Create the first accounts: copy `entwickler/install-1.0.php` to `public/install.php`, open `https://your-site/install.php`, enter your `install_key` and the account details (the installer creates two accounts; the first becomes the administrator), then **delete `install.php` from the server**. More people can be invited later under Settings → User management.
5. Optional: add a cron job for notes by email (see below).

Further guides (German): `INSTALLATION_ALL_INKL.md`, `GOOGLE_LOGIN_EINRICHTEN.md`, `CLAUDE_EINRICHTEN.md`, `OBSIDIAN_EINRICHTEN.md`, `PASSWORT_ZURUECKSETZEN.md`.

### Notes by email

1. In **Settings → Capture → Notes by email**, enter your IMAP server, port, folder, user name and password (the password is stored encrypted). Use **Test connection** to check it.
2. Create a cron job at your web host that opens the fetch address every 5 minutes. The settings page shows the exact address and a `crontab` line for administrators:

   ```
   https://notes.example.com/cron.php?key=YOUR_CRON_KEY
   ```
3. Send an email to the mailbox. Add your personal code (shown in the settings) to the subject, or enable **Emails without a code** to accept mail from your saved sender addresses.

## Deployment with GitHub Actions

`.github/workflows/deploy.yml` uploads `app/` and `public/` to your web space over FTPS on every push to `main`, after the tests passed. Set these repository secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`, `FTP_SERVER_DIR` (the folder that contains `app/`, `public/` and `config.php`, with a trailing `/`). Optionally set `SITE_URL` to enable a smoke test after the upload. `config.php`, `storage/` and everything else on the server stay untouched, because `config.php` is never part of the repository.

Files loaded with a version query (`assets/onota.css?v=2.0`) are cached by browsers for a year (`public/.htaccess`). When you change such a file, raise its version number where it is loaded (usually `public/shell.html`). The deploy workflow checks this with `.github/scripts/check-asset-versions.sh` and stops if a changed file kept its old number.

### Tests, smoke test and rollback

- Every pull request and every push outside `main` runs `.github/workflows/tests.yml`: PHP syntax, asset version check and all automatic tests against a throw-away instance (`entwickler/ci/run-tests.sh`, also runnable locally). A push to `main` deploys only if those tests pass. In an emergency, run the deploy workflow by hand with *skip tests*.
- After the upload the workflow requests the start page and the API of your site and fails if they do not answer (needs the optional `SITE_URL` secret).
- The upload removes files from the server that no longer exist in the repository, but only inside `app/`, `public/assets/` and `public/vendor/`.
- Rollback: revert the faulty pull request on `main`. The deploy workflow then restores the previous state.

## Security notes

- `config.php` holds your credentials. It is listed in `.gitignore`: never commit it and never put it inside `public/`.
- Sessions use `SameSite=Strict` cookies, CSRF tokens on every write, rate limiting on sign-in and sensitive actions, and a strict Content-Security-Policy.
- Link previews are fetched server-side with protections against requests to internal addresses. The mailbox connection only accepts public IMAP hosts.
- Mailbox passwords are encrypted with a key stored in `storage/mailbox.key`. Back up `storage/` together with the database.

## Tests

Tests live in `entwickler/` and must never run against a production database or a real mailbox. Start a throw-away copy with a synthetic `config.php`, then run the scripts in the order listed in `entwickler/TESTS.txt` (Node 20 or newer). Browser tests use Playwright. Newer feature tests sit in `entwickler/editor`, `entwickler/organisieren`, `entwickler/paket3`. `entwickler/ci/run-tests.sh` runs all of them against a throw-away instance, the same way the test workflow does. What no emulator can check (touch gestures, screen readers, a real mailbox) is listed in `entwickler/GERAETETEST.md`.

## Language

The interface and the public documentation are English. Code comments, the test names and some older guides (`*_EINRICHTEN.md`, `INSTALLATION_ALL_INKL.md`) are German, because the project started as a private tool. New contributions should be written in English.

## Demo page

`demo/onota-demo.html` is generated from the current front end. To rebuild it after changing the interface:

```
python3 entwickler/demo/build-demo.py
```

The sample data lives in `entwickler/demo/demo-mock.js`.

## License

Copyright (C) 2026 Andreas Rassele.

Onota is free software under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). You may use, study, change and share it. If you run a modified version for other people over a network, the AGPL requires you to offer them the source code of your version, for example with a link in the interface.

## Third-party components

See `THIRD_PARTY.txt` and `NOTO_LICENSE.txt`. Fonts: Inter, Encode Sans and Urbanist (SIL Open Font License).
