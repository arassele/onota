<?php
// Testet die Entscheidung "Mail importieren oder überspringen", inkl. Mails ohne Code.
// Aufruf: php entwickler/paket3/mail-ohne-code-test.php <Testinstanz-Ordner mit app/ und config.php>
require rtrim($argv[1]??'.','/').'/app/core.php';
require_once rtrim($argv[1]??'.','/').'/app/mail.php';
$fail=0;function ok(bool $c,string $m):void{global $fail;echo ($c?'PASS ':'FAIL ').$m."\n";if(!$c)$fail=1;}
$u=['id'=>1,'mail_key'=>'abcdef0123456789abcdef0123456789'];$allowed=['ich@example.org'];
$hdrOk="Received: x\r\nAuthentication-Results: mx.host.de; dkim=pass header.d=example.org header.s=sel; spf=pass smtp.mailfrom=ich@example.org\r\nFrom: ich@example.org\r\n";
$hdrNone="Received: x\r\nFrom: ich@example.org\r\n";
$hdrFail="Authentication-Results: mx.host.de; dkim=fail header.d=example.org; spf=fail smtp.mailfrom=ich@example.org\r\n";
$hdrOther="Authentication-Results: mx.host.de; dkim=pass header.d=evil.com; spf=pass smtp.mailfrom=bounce@evil.com\r\n";
$hdrSub="Authentication-Results: mx.host.de;\r\n\tdkim=pass header.d=mail.example.org\r\n";
$hdrSpoof="X-Authentication-Results: dkim=pass header.d=example.org\r\n";
$r=fn(array $p,string $subj,string $sender,string $h,array $al=null,bool $pers=false,int $size=1000)=>mail_skip_reason($u,$p,$subj,$sender,$h,$al??$allowed,$pers,$size);
ok($r([],'Hallo','ich@example.org',$hdrOk)!=='','Ohne Code und ohne Option: übersprungen');
ok($r([],'Hallo [n:'.$u['mail_key'].']','ich@example.org',$hdrNone)==='','Mit Code: importiert (wie bisher)');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrOk)==='','Option an, erlaubter Absender, SPF/DKIM bestanden: importiert');
ok($r(['mail_nocode'=>true],'Hallo','fremd@example.org',$hdrOk)!=='','Option an, fremder Absender: übersprungen');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrOk,[])!=='','Option an, aber keine Absenderliste: übersprungen');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrNone)!=='','Option an, keine Authentication-Results: übersprungen');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrFail)!=='','Option an, SPF/DKIM fehlgeschlagen: übersprungen');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrOther)!=='','Prüfung für eine andere Domain zählt nicht');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrSub)==='','Unterdomain mit DKIM-Pass wird akzeptiert');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrSpoof)!=='','Ähnlich benannte Kopfzeile (X-Authentication-Results) zählt nicht');
ok($r(['mail_nocode'=>true,'mail_require_auth'=>false],'Hallo','ich@example.org',$hdrNone)==='','Prüfung abgeschaltet: importiert, wenn Absender passt');
ok($r(['mail_nocode'=>true,'mail_require_auth'=>false],'Hallo','fremd@example.org',$hdrNone)!=='','Prüfung abgeschaltet, fremder Absender: übersprungen');
ok($r(['mail_nocode'=>true],'Hallo','ICH@Example.ORG',$hdrOk)==='','Groß-/Kleinschreibung der Adresse egal');
ok($r(['mail_nocode'=>true],'Hallo','ich@example.org',$hdrOk,null,false,20*1024*1024)!=='','Zu große Mail wird übersprungen');
ok($r([],'Hallo [n:'.$u['mail_key'].']','fremd@example.org',$hdrNone)!=='','Mit Code, aber fremder Absender: übersprungen');
exit($fail);
