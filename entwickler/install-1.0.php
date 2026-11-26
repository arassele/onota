<?php
require dirname(__DIR__).'/app/core.php';
security();
$error='';$done=false;
try {
    $installed=false;
    try {$installed=(int)sql('SELECT COUNT(*) FROM users')->fetchColumn()>0;} catch(PDOException $e) { /* Table may not exist before setup. */ }
    if($installed){http_response_code(403);exit('Chang ist bereits eingerichtet. Bitte install.php vom Webspace löschen.');}
    if($_SERVER['REQUEST_METHOD']==='POST') {
        csrf(); throttle('setup:'.($_SERVER['REMOTE_ADDR']??''),10);
        $key=config()['install_key'];
        if(strlen($key)<32 || str_starts_with($key,'HIER-') || !hash_equals($key,$_POST['key']??'')) throw new RuntimeException('Installationsschlüssel stimmt nicht oder wurde noch nicht ersetzt.');
        $accounts=[];
        for($i=1;$i<=2;$i++) { $name=trim($_POST['name'.$i]??'');$email=strtolower(trim($_POST['email'.$i]??''));$pw=$_POST['password'.$i]??'';
            if(!$name||mb_strlen($name)>100||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>190||strlen($pw)<12||strlen($pw)>200)throw new RuntimeException('Für beide Benutzer Name, gültige E-Mail und Passwort mit 12 bis 200 Zeichen angeben.');
            $accounts[]=[$name,$email,$pw];
        }
        if($accounts[0][1]===$accounts[1][1])throw new RuntimeException('Bitte zwei unterschiedliche E-Mail-Adressen verwenden.');
        $lock=fopen(config()['storage'].'/install.lock','c+');if(!$lock||!flock($lock,LOCK_EX))throw new RuntimeException('Einrichtung bereits aktiv.');
        schema();if((int)sql('SELECT COUNT(*) FROM users')->fetchColumn()>0)throw new RuntimeException('Bereits eingerichtet.');
        db()->beginTransaction();foreach($accounts as $a)add_user(...$a);db()->commit();flock($lock,LOCK_UN);fclose($lock);$done=true;
    }
} catch(Throwable $e) {if(isset($accounts)&&db()->inTransaction())db()->rollBack();$error=$e instanceof PDOException?'Datenbankverbindung oder Tabellenanlage fehlgeschlagen. Bitte config.php und Datenbankrechte prüfen.':$e->getMessage();}
function esc(string $s):string{return htmlspecialchars($s,ENT_QUOTES,'UTF-8');}
?><!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chang einrichten</title><link rel="stylesheet" href="assets/style.css"><body><main class="setup"><img src="assets/logo.svg" width="72" alt="Chang Elefant"><p class="eyebrow">CHANG · ช้าง</p><h1>Ein Platz für eure Gedanken.</h1>
<?php if($done):?><p>Beide Benutzerkonten wurden angelegt. Lösche jetzt <strong>public/install.php</strong> vom Webspace.</p><a class="primary button" href="index.php">Zu Chang</a>
<?php else: ?><p>Erstelle zwei private Benutzerkonten. Die Zugangsdaten bleiben auf deinem Webspace.</p><p class="error" role="alert"><?=esc($error)?></p><form method="post"><input type="hidden" name="csrf" value="<?=esc($_SESSION['csrf'])?>"><label>Installationsschlüssel<input name="key" type="password" required autocomplete="off"></label>
<?php for($i=1;$i<=2;$i++):?><fieldset><legend>Person <?=$i?></legend><label>Name<input name="name<?=$i?>" required maxlength="100"></label><label>E-Mail<input name="email<?=$i?>" type="email" required maxlength="190" autocomplete="off"></label><label>Passwort<input name="password<?=$i?>" type="password" required minlength="12" maxlength="200" autocomplete="new-password"></label></fieldset><?php endfor;?><button class="primary">Chang einrichten</button></form><p class="small">PHP <?=esc(PHP_VERSION)?> · IMAP <?=function_exists('imap_open')?'verfügbar':'nicht verfügbar – E-Mail-Import benötigt das PHP-Modul IMAP'?></p><?php endif;?></main></body></html>
