<?php
declare(strict_types=1);
// Eigenes Eingangspostfach (IMAP) pro Benutzer in den Einstellungen, dazu die Hinweise zum automatischen Abruf (Cronjob).
// Zugangsdaten liegen verschlüsselt in der Datenbank; der Schlüssel liegt in storage/mailbox.key.
function mailbox_schema(): void {
    static $done=false; if($done)return; $done=true;
    db()->exec('CREATE TABLE IF NOT EXISTS user_mailboxes (user_id INTEGER PRIMARY KEY,host VARCHAR(190) NOT NULL,port INTEGER NOT NULL DEFAULT 993,security VARCHAR(8) NOT NULL DEFAULT \'ssl\',username VARCHAR(190) NOT NULL,password_enc TEXT NOT NULL,folder VARCHAR(190) NOT NULL DEFAULT \'INBOX\',enabled INTEGER NOT NULL DEFAULT 1,last_run VARCHAR(30) NULL,last_status VARCHAR(255) NULL,updated_at VARCHAR(30) NOT NULL)'.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
}
function mailbox_key(): string {
    $file=config()['storage'].'/mailbox.key';
    if(!is_file($file)){file_put_contents($file,bin2hex(random_bytes(32)),LOCK_EX);@chmod($file,0600);}
    return hex2bin(trim((string)file_get_contents($file)))?:'';
}
function mailbox_encrypt(string $plain): string {
    $iv=random_bytes(12);$tag='';$c=openssl_encrypt($plain,'aes-256-gcm',mailbox_key(),OPENSSL_RAW_DATA,$iv,$tag);
    if($c===false)throw new RuntimeException('Encryption failed.');return base64_encode($iv.$tag.$c);
}
function mailbox_decrypt(string $blob): string {
    $raw=base64_decode($blob,true);if($raw===false||strlen($raw)<29)return '';
    $p=openssl_decrypt(substr($raw,28),'aes-256-gcm',mailbox_key(),OPENSSL_RAW_DATA,substr($raw,0,12),substr($raw,12,16));
    return $p===false?'':$p;
}
/** Hostname prüfen und sicherstellen, dass er nicht auf interne Adressen zeigt (der Server verbindet sich im Auftrag des Benutzers). */
function mailbox_host_ok(string $host): bool {
    if(!preg_match('/^(?=.{1,190}$)[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/D',$host))return false;
    if(!empty(config()['link_preview_allow_private']))return true;   // nur für Tests
    $ips=@gethostbynamel($host);if(!$ips)return false;
    foreach($ips as $ip)if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE))return false;
    return true;
}
function mailbox_path(array $m): string {
    $port=(int)($m['port']??993);$sec=($m['security']??'ssl')==='tls'?'imap/tls':'imap/ssl';
    $folder=(string)($m['folder']??'INBOX');if($folder==='')$folder='INBOX';
    return '{'.$m['host'].':'.$port.'/'.$sec.'}'.$folder;
}
/** Postfächer aus config.php plus die in den Einstellungen gespeicherten (mit entschlüsseltem Passwort). */
function mailbox_all(): array {
    $boxes=config()['mailboxes']??[];
    mailbox_schema();
    foreach(sql('SELECT m.*,u.email FROM user_mailboxes m JOIN users u ON u.id=m.user_id WHERE m.enabled=1')->fetchAll() as $r){
        foreach($boxes as $b)if(strtolower(trim($b['owner_email']??''))===strtolower($r['email'])&&($b['username']??'')===$r['username'])continue 2;
        $boxes[]=['owner_email'=>$r['email'],'host'=>$r['host'],'port'=>(int)$r['port'],'security'=>$r['security'],'username'=>$r['username'],'password'=>mailbox_decrypt((string)$r['password_enc']),'folder'=>$r['folder'],'allowed_from'=>[],'db_user'=>(int)$r['user_id']];
    }
    return $boxes;
}
function mailbox_record(int $uid,string $status): void {
    mailbox_schema();sql('UPDATE user_mailboxes SET last_run=?,last_status=? WHERE user_id=?',[date('c'),mb_substr($status,0,250),$uid]);
}
function mailbox_cron_info(array $u): array {
    $last=config()['storage'].'/cron.last';$ts=is_file($last)?(int)@file_get_contents($last):0;
    $info=['imap'=>function_exists('imap_open'),'last_cron'=>$ts?date('c',$ts):null,'is_admin'=>(account((int)$u['id'])['role']??'')==='admin'];
    if($info['is_admin']&&strlen((string)(config()['cron_key']??''))>=32){$base=rtrim((string)config()['base_url'],'/');$key=(string)config()['cron_key'];
        $info['cron_url']=$base.'/cron.php?key='.$key;$info['cron_command']='curl -fsS -H "X-Chang-Cron-Key: '.$key.'" '.$base.'/cron.php';}
    return $info;
}
function mailbox_api(string $action,array $u): void {
    $uid=(int)$u['id'];
    if($action==='mailbox_get'){
        mailbox_schema();$m=sql('SELECT host,port,security,username,folder,enabled,last_run,last_status,password_enc FROM user_mailboxes WHERE user_id=?',[$uid])->fetch();
        $cfg=array_values(array_filter(config()['mailboxes']??[],fn($b)=>strtolower(trim($b['owner_email']??''))===strtolower($u['email'])));
        if($m){$m['has_password']=$m['password_enc']!=='';unset($m['password_enc']);}
        output(['mailbox'=>$m?:null,'config_mailbox'=>$cfg?['host'=>$cfg[0]['host']??'','username'=>$cfg[0]['username']??'']:null,'cron'=>mailbox_cron_info($u)]);
    }
    if($action==='mailbox_remove'){mailbox_schema();$a=body();throttle('mailbox:'.$uid,20,3600);if(!password_verify((string)($a['password']??''),$u['password']))fail('Current password is incorrect.',403);sql('DELETE FROM user_mailboxes WHERE user_id=?',[$uid]);output(['ok'=>true]);}
    if($action==='mailbox_save'||$action==='mailbox_test'){
        mailbox_schema();$a=body();throttle('mailbox:'.$uid,20,3600);
        if(!password_verify((string)($a['password']??''),$u['password']))fail('Current password is incorrect.',403);
        $host=strtolower(textfield($a,'host',190));$user=textfield($a,'username',190);$folder=textfield($a,'folder',190)?:'INBOX';
        $port=(int)($a['port']??993);$sec=($a['security']??'ssl')==='tls'?'tls':'ssl';
        if(!in_array($port,[143,993],true))fail('Port must be 993 (SSL) or 143 (STARTTLS).');
        if(!mailbox_host_ok($host))fail('Please enter a valid public IMAP server name, for example imap.example.com.');
        if($user==='')fail('Please enter the mailbox user name.');
        if(preg_match('/[\x00-\x1f{}]/',$folder))fail('Invalid folder name.');
        $existing=sql('SELECT password_enc FROM user_mailboxes WHERE user_id=?',[$uid])->fetchColumn();
        $mpw=(string)($a['mailbox_password']??'');if($mpw===''&&$existing)$mpw=mailbox_decrypt((string)$existing);
        if($mpw==='')fail('Please enter the mailbox password.');if(strlen($mpw)>300)fail('Password too long.');
        if($action==='mailbox_test'){
            if(!function_exists('imap_open'))fail('The PHP IMAP module is not available on this server.');
            imap_timeout(IMAP_OPENTIMEOUT,10);imap_timeout(IMAP_READTIMEOUT,15);
            $path=mailbox_path(['host'=>$host,'port'=>$port,'security'=>$sec,'folder'=>$folder]);
            $imap=@imap_open($path,$user,$mpw,OP_READONLY,1);
            if(!$imap){imap_errors();imap_alerts();fail('Connection failed. Check server, port, user name, password and folder.');}
            $n=imap_num_msg($imap);imap_close($imap);imap_errors();imap_alerts();output(['ok'=>true,'messages'=>$n]);
        }
        $enc=mailbox_encrypt($mpw);$now=date('c');
        db()->beginTransaction();sql('DELETE FROM user_mailboxes WHERE user_id=?',[$uid]);
        sql('INSERT INTO user_mailboxes(user_id,host,port,security,username,password_enc,folder,enabled,updated_at) VALUES(?,?,?,?,?,?,?,1,?)',[$uid,$host,$port,$sec,$user,$enc,$folder,$now]);db()->commit();
        output(['ok'=>true]);
    }
}
