<?php
require dirname(__DIR__).'/app/core.php';security();
http_response_code(200);header('Content-Type: text/html; charset=utf-8');
?><!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Onota · Share</title><link rel="stylesheet" href="assets/offline.css"><h1>Please open Onota</h1><p>The handover could not be processed yet. Open the installed Onota app once while online and then share again. Alternatively, paste a link or choose a file under “Import”.</p><p>No note was created.</p><a href="index.php">Open Onota</a></html>
