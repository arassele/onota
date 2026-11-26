<?php
require dirname(__DIR__).'/app/core.php';
security();
// The login form may redirect to Google's OAuth account chooser.
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com");
readfile(__DIR__.'/shell.html');
