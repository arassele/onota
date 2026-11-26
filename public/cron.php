<?php
require dirname(__DIR__).'/app/core.php';
header('Cache-Control: no-store');header('Referrer-Policy: no-referrer');header('X-Content-Type-Options: nosniff');
if(str_starts_with(config()['base_url'],'https://') && ($_SERVER['HTTPS']??'')!=='on'){http_response_code(400);exit('HTTPS required.');}
$key=config()['cron_key'];
if(strlen($key)<32||str_starts_with($key,'HIER-')||!hash_equals($key,$_SERVER['HTTP_X_CHANG_CRON_KEY']??$_GET['key']??'')){http_response_code(403);exit('Access denied.');}
require dirname(__DIR__).'/app/mail.php';
@file_put_contents(config()['storage'].'/cron.last',(string)time());
try{upgrade_schema();advanced_schema();$backups=scheduled_backups();try{$mail=import_mailboxes();}catch(Throwable $e){$mail=['errors'=>1,'error'=>'Email fetch failed. Check the IMAP module and configuration.'];}output($mail+['backups'=>$backups]);}catch(Throwable $e){output(['error'=>$e->getMessage()],500);}
