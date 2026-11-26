<?php
// Pure parser fixtures; no server and no mailbox credentials used.
require dirname(__DIR__).'/app/mail.php';
define('FT_UID',1);define('FT_PEEK',2);
function imap_mime_header_decode($s){return [(object)['charset'=>'UTF-8','text'=>$s]];}
function imap_body($i,$u,$f){return $GLOBALS['fixture'][''];}
function imap_fetchbody($i,$u,$s,$f){return $GLOBALS['fixture'][$s];}
function verify($v,$label){if(!$v)throw new RuntimeException($label);echo "PASS $label\n";}
$GLOBALS['fixture']=[''=>'Gr=C3=BC=C3=9Fe'];
$p=(object)['type'=>0,'subtype'=>'PLAIN','encoding'=>4,'parameters'=>[(object)['attribute'=>'charset','value'=>'UTF-8']]];
$r=mime_parts(null,1,$p);verify($r['texts'][0]['text']==='Grüße','quoted printable and Unicode');
$GLOBALS['fixture']=['1'=>'<html><head><style>evil</style></head><body><p>Hallo</p><script>bad()</script><p>Welt</p></body></html>','2'=>base64_encode('Attachment')];
$p=(object)['parts'=>[(object)['type'=>0,'subtype'=>'HTML','encoding'=>0],(object)['type'=>3,'subtype'=>'PDF','encoding'=>3,'dparameters'=>[(object)['attribute'=>'filename','value'=>'Beleg.pdf']]]]];
$r=mime_parts(null,1,$p);verify(str_contains($r['texts'][0]['text'],'Hallo')&&!str_contains($r['texts'][0]['text'],'bad')&&!str_contains($r['texts'][0]['text'],'evil'),'HTML scripts and styles removed');verify(count($r['files'])===1&&$r['files'][0]['bytes']==='Attachment'&&$r['files'][0]['name']==='Beleg.pdf','base64 attachment extracted');
$p=(object)['parts'=>[(object)['parts'=>[(object)['type'=>0,'subtype'=>'PLAIN','encoding'=>0]]]]];$GLOBALS['fixture']=['1.1'=>'Nested text'];$r=mime_parts(null,1,$p);verify($r['texts'][0]['text']==='Nested text','nested MIME parts');
echo "4 parser checks passed\n";
