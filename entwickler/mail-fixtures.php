<?php
// Disposable synthetic fixtures. No network or real mailbox credentials.
require dirname(__DIR__).'/app/core.php';
require_once dirname(__DIR__).'/app/sender_settings.php';
$checks=0;
function verify($ok,$label){global $checks;if(!$ok)throw new RuntimeException($label);$checks++;echo "PASS $label\n";}
schema();add_user('A','a@example.test','test-password-one');add_user('B','b@example.test','test-password-two');
verify(saved_sender_addresses(1)===null,'old database has no sender table; read works');
verify(effective_sender_addresses(1,['allowed_from'=>['Legacy@Example.Test']])===['legacy@example.test'],'legacy config fallback');
$list=save_sender_addresses(1," First@Example.Test \nsecond@example.test;FIRST@example.test,second@example.test");
verify($list===['first@example.test','second@example.test'],'multiple separators, case and deduplication');
verify(saved_sender_addresses(2)===null,'other user remains untouched');
save_sender_addresses(2,'person2@example.test');
verify(saved_sender_addresses(2)===['person2@example.test'],'separate list for user two');
verify(effective_sender_addresses(1,['allowed_from'=>['legacy@example.test']])===$list,'saved addresses override config fallback');
try{save_sender_addresses(1,"valid@example.test\ninvalid-address");throw new LogicException('accepted invalid');}catch(RuntimeException $e){verify(saved_sender_addresses(1)===$list,'invalid input leaves saved list unchanged');}
try{save_sender_addresses(1,implode("\n",array_map(fn($i)=>"mail$i@example.test",range(1,21))));throw new LogicException('accepted too many');}catch(RuntimeException $e){verify(saved_sender_addresses(1)===$list,'limit of 20 addresses');}
save_sender_addresses(1,'');verify(saved_sender_addresses(1)===[],'empty list stored explicitly');verify(effective_sender_addresses(1,['allowed_from'=>['legacy@example.test']])===[],'empty saved list overrides restrictive fallback');
save_sender_addresses(1,implode("\n",$list));
$view=sender_settings_view(sql('SELECT * FROM users WHERE id=1')->fetch());verify($view['mailbox_count']===1&&$view['source']==='settings','settings reports mapped mailbox');
$view=sender_settings_view(sql('SELECT * FROM users WHERE id=2')->fetch());verify($view['mailbox_count']===0,'unmapped user shown correctly');
foreach(['FT_UID'=>1,'FT_PEEK'=>2,'IMAP_OPENTIMEOUT'=>1,'IMAP_READTIMEOUT'=>2,'IMAP_WRITETIMEOUT'=>3,'OP_READONLY'=>1,'SA_UIDVALIDITY'=>1,'SE_UID'=>1] as $k=>$v)define($k,$v);
function imap_timeout(...$a){return true;}function imap_open(...$a){return new stdClass();}function imap_status(...$a){return (object)['uidvalidity'=>1];}function imap_search(...$a){return array_keys($GLOBALS['messages']);}
function imap_fetchheader($m,$uid,$f){return $GLOBALS['messages'][$uid]['headers']??"From: fixture@example.test\r\n";}
function imap_fetch_overview($m,$uid,$f){return [(object)$GLOBALS['messages'][(int)$uid]];}
function imap_mime_header_decode($s){return [(object)['charset'=>'UTF-8','text'=>$s]];}
function imap_rfc822_parse_adrlist($s,$d){[$mailbox,$host]=explode('@',$s,2);return [(object)compact('mailbox','host')];}
function imap_fetchstructure(...$a){return (object)['type'=>0,'subtype'=>'PLAIN','encoding'=>0];}
function imap_body(...$a){return 'Synthetic email note';}function imap_close(...$a){return true;}function imap_errors(){return [];}function imap_alerts(){return [];}
require dirname(__DIR__).'/app/mail.php';
$key=sql('SELECT mail_key FROM users WHERE id=1')->fetchColumn();$tag='[n:'.$key.']';
function message($sender,$tag){static $n=0;$n++;return ['from'=>$sender,'subject'=>'Test '.$n.' '.$tag,'size'=>100];}
$GLOBALS['messages']=[1=>message('first@example.test',$tag),2=>message('second@example.test',$tag),3=>message('stranger@example.test',$tag),4=>message('first@example.test','wrong-code'),5=>message('FIRST@EXAMPLE.TEST',$tag)];
$s=import_mailboxes();verify($s['imported']===3&&$s['skipped']===2&&$s['errors']===0,'actual importer accepts both senders and checks personal code');
verify((int)sql('SELECT COUNT(*) FROM notes WHERE user_id=2')->fetchColumn()===0,'import does not leak into user two');
$s=import_mailboxes();verify($s['imported']===0&&$s['skipped']===0&&$s['errors']===0,'repeated run does not duplicate messages');
save_sender_addresses(1,'second@example.test');$GLOBALS['messages'][6]=message('first@example.test',$tag);$GLOBALS['messages'][7]=message('second@example.test',$tag);$GLOBALS['messages'][8]=message('person2@example.test',$tag);
$s=import_mailboxes();verify($s['imported']===1&&$s['skipped']===2,'removal applies next run and other user addresses do not authorize sender');
echo "$checks sender/import checks passed\n";

verify((int)sql("SELECT COUNT(*) FROM attachments WHERE mime='message/rfc822'")->fetchColumn()===4,'original emails retained');
verify((int)sql('SELECT COUNT(*) FROM mail_logs')->fetchColumn()===8,'import and skips logged');
sql('UPDATE users SET mail_key=? WHERE id=1',['idea7']);
set_pref(1,['mail_address'=>'personal@example.test','rules'=>[['sender'=>'second@example.test','book_id'=>2]],'auto_backup'=>true]);
$GLOBALS['messages'][9]=message('second@example.test','[n:idea7]');
$GLOBALS['messages'][10]=message('second@example.test','no-code');$GLOBALS['messages'][10]['headers']="Delivered-To: personal@example.test\r\n";
$GLOBALS['messages'][11]=message('second@example.test','no-code');$GLOBALS['messages'][11]['headers']="To: personal@example.test\r\n";
$GLOBALS['messages'][12]=message('stranger@example.test','no-code');$GLOBALS['messages'][12]['headers']="Delivered-To: personal@example.test\r\n";
$s=import_mailboxes();verify($s['imported']===2&&$s['skipped']===2,'custom code and assigned envelope alias; untrusted To and sender rejected');
verify((int)sql('SELECT COUNT(*) FROM notes WHERE notebook_id=2')->fetchColumn()===2,'sender route applies');
$r=scheduled_backups();verify(count($r)===1&&$r[0]['ok'],'scheduled backup created');
verify(scheduled_backups()===[],'daily backup not duplicated');
verify(count(backup_list(1))===1,'backup retained');
echo "$checks total mail and scheduler checks passed\n";

$GLOBALS['messages'][13]=$GLOBALS['messages'][9];$GLOBALS['messages'][13]['subject']='Fwd: '.$GLOBALS['messages'][9]['subject'];
$s=import_mailboxes();verify($s['imported']===0&&$s['skipped']===1,'same content forwarded under new UID recognized');
sql('UPDATE account_state SET active=0 WHERE user_id=1');$GLOBALS['messages'][14]=message('second@example.test','[n:idea7]');$s=import_mailboxes();verify($s['imported']===0&&$s['errors']===0,'disabled account receives no mail imports');verify(scheduled_backups()===[],'disabled account no scheduled backups');
echo "$checks mail checks passed\n";
