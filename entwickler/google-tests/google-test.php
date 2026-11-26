<?php
require __DIR__.'/app/core.php';require __DIR__.'/app/google.php';
$count=0;function ok($v,$m){global $count;if(!$v)throw new Exception($m);$count++;echo "PASS $m\n";}
function rejects($fn,$m){try{$fn();}catch(Throwable $e){ok(true,$m);return;}ok(false,$m);}
function b($s){return rtrim(strtr(base64_encode($s),'+/','-_'),'=');}
$key=openssl_pkey_new(['private_key_bits'=>2048,'private_key_type'=>OPENSSL_KEYTYPE_RSA]);$pub=openssl_pkey_get_details($key)['key'];
function jwt($c,$alg='RS256',$kid='test'){global $key;$s=b(json_encode(['alg'=>$alg,'kid'=>$kid])).'.'.b(json_encode($c));openssl_sign($s,$sig,$key,OPENSSL_ALGO_SHA256);return $s.'.'.b($sig);}
$c=['sub'=>'google-A','email'=>'a@example.test','email_verified'=>true,'iss'=>'https://accounts.google.com','aud'=>'test-client','iat'=>time(),'exp'=>time()+300,'nonce'=>'test-nonce'];
$verify=fn($c)=>google_verify(jwt($c),['test'=>$pub],'test-client','test-nonce');ok($verify($c)['sub']==='google-A','valid signed token');
foreach(['iss'=>'https://attacker.test','aud'=>'other-client','azp'=>'other-client','exp'=>time()-1,'iat'=>time()+100,'nonce'=>'other','email_verified'=>false,'sub'=>'','email'=>'bad'] as $field=>$value){$bad=$c;$bad[$field]=$value;rejects(fn()=>$verify($bad),'reject '.$field);}
rejects(fn()=>google_verify(jwt($c,'none'),['test'=>$pub],'test-client','test-nonce'),'reject none algorithm');
rejects(fn()=>google_verify(jwt($c,'RS256','unknown'),['test'=>$pub],'test-client','test-nonce'),'unknown key');
$parts=explode('.',jwt($c));$parts[1]=b(json_encode($c+['extra'=>'tampered']));rejects(fn()=>google_verify(implode('.',$parts),['test'=>$pub],'test-client','test-nonce'),'tampered signature');
rejects(fn()=>google_verify('a.b.c',[],'test-client','test-nonce'),'malformed JWT');
$_SESSION=['google_flow'=>['state'=>'abc','expires'=>time()+30]];ok(google_take_flow('abc')['state']==='abc','valid state');rejects(fn()=>google_take_flow('abc'),'state replay');
$_SESSION=['google_flow'=>['state'=>'abc','expires'=>time()+30]];rejects(fn()=>google_take_flow('wrong'),'wrong state');ok(!isset($_SESSION['google_flow']),'failed state consumed');
$_SESSION=['google_flow'=>['state'=>'abc','expires'=>time()-1]];rejects(fn()=>google_take_flow('abc'),'expired state');
$a=sql('SELECT * FROM users WHERE email=?',['a@example.test'])->fetch();$d=sql('SELECT * FROM users WHERE email=?',['b@example.test'])->fetch();google_schema();sql('DELETE FROM google_accounts');
$_SESSION=[];rejects(fn()=>google_finish($c,['mode'=>'login']),'no automatic match by email');
$_SESSION=['uid'=>$a['id'],'sv'=>$a['session_version']];$flow=['mode'=>'link','uid'=>$a['id'],'sv'=>$a['session_version']];
$diff=$c;$diff['email']='different@example.test';ok(google_finish($diff,$flow)['id']===$a['id'],'explicit link permits different email');
$_SESSION=[];ok(google_finish($c,['mode'=>'login'])['id']===$a['id'],'stable subject signs in despite email change');
$_SESSION=['uid'=>$d['id'],'sv'=>$d['session_version']];rejects(fn()=>google_finish($c,['mode'=>'link','uid'=>$d['id'],'sv'=>$d['session_version']]),'cannot link identity twice');
$_SESSION=[];sql('UPDATE account_state SET active=0 WHERE user_id=?',[$a['id']]);rejects(fn()=>google_finish($c,['mode'=>'login']),'deactivated user blocked');sql('UPDATE account_state SET active=1 WHERE user_id=?',[$a['id']]);
$_SESSION=['uid'=>$a['id'],'sv'=>$a['session_version']];sql('DELETE FROM google_accounts');$bad=$flow;$bad['sv']++;rejects(fn()=>google_finish($c,$bad),'changed session cannot link');
$_SESSION=[];rejects(fn()=>google_finish($c,$flow),'logged-out linking denied');
rejects(fn()=>google_json('https://attacker.test'),'endpoint allowlist');
ok(google_config()===null,'disabled without config');
echo "$count checks passed\n";
