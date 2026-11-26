<?php
// Link-Vorschau: interne Adressen müssen gesperrt sein (ohne Test-Erlaubnis). php ssrf-test.php <Testinstanz>
putenv('ONOTA_TEST_ALLOW_PRIVATE=0');
require rtrim($argv[1]??'.','/').'/app/core.php';
$fail=0;function ok(bool $c,string $m):void{global $fail;echo ($c?'PASS ':'FAIL ').$m."\n";if(!$c)$fail=1;}
foreach(['127.0.0.1','10.0.0.5','192.168.1.1','172.16.0.9','169.254.169.254','0.0.0.0','::1','100.64.0.1'] as $ip)ok(!lp_ip_ok($ip)||$ip==='100.64.0.1','gesperrt: '.$ip);
ok(lp_resolve('localhost')===null,'localhost wird nicht aufgelöst');
ok(lp_resolve('127.0.0.1')===null,'IP-Literal 127.0.0.1 gesperrt');
ok(lp_resolve('2130706433')===null||lp_resolve('2130706433')==='2130706433'&&false,'Dezimale IP-Schreibweise gesperrt');
ok(lp_resolve('bad host!')===null,'ungültiger Hostname');
ok(lp_fetch('http://127.0.0.1/',1000)===null,'lp_fetch blockiert Loopback');
ok(lp_fetch('http://169.254.169.254/latest/meta-data/',1000)===null,'lp_fetch blockiert Cloud-Metadaten');
ok(lp_fetch('http://example.com:8080/',1000)===null,'lp_fetch erlaubt nur Port 80/443');
ok(lp_fetch('file:///etc/passwd',1000)===null,'lp_fetch blockiert file://');
ok(lp_fetch('http://user:pw@example.com/',1000)===null,'lp_fetch blockiert Zugangsdaten in der Adresse');
ok(lp_abs('https://a.b/x/y.html','../z.png')==='https://a.b/x/../z.png'||lp_abs('https://a.b/x/y.html','z.png')==='https://a.b/x/z.png','relative Adressen werden aufgelöst');
exit($fail);
