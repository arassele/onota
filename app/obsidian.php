<?php
declare(strict_types=1);
function obs_schema(): void {
 static $ready=false;if($ready)return;
 $id=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INTEGER PRIMARY KEY AUTO_INCREMENT':'INTEGER PRIMARY KEY AUTOINCREMENT';
 foreach([
 "obs_installation (id INTEGER PRIMARY KEY,identity VARCHAR(64) NOT NULL)",
 "obs_tokens (id $id,user_id INTEGER NOT NULL,book_id INTEGER NOT NULL,name VARCHAR(100) NOT NULL,token_hash VARCHAR(64) NOT NULL UNIQUE,session_version INTEGER NOT NULL,created_at VARCHAR(30) NOT NULL,last_used VARCHAR(30) NOT NULL DEFAULT '')",
 "obs_receipts (user_id INTEGER NOT NULL,book_id INTEGER NOT NULL,request_id VARCHAR(64) NOT NULL,payload_hash VARCHAR(64) NOT NULL,response MEDIUMTEXT NOT NULL,PRIMARY KEY(user_id,book_id,request_id))"
 ] as $table)db()->exec('CREATE TABLE IF NOT EXISTS '.$table.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
 $ins=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INSERT IGNORE':'INSERT OR IGNORE';sql($ins.' INTO obs_installation VALUES(1,?)',[bin2hex(random_bytes(24))]);$ready=true;
}
function obs_web_api(string $action,array $u): void {
 if(!in_array($action,['obs_tokens','obs_create_token','obs_revoke_token'],true))return;obs_schema();$uid=(int)$u['id'];
 if($action==='obs_tokens')output(['tokens'=>sql('SELECT id,book_id,name,created_at,last_used,session_version FROM obs_tokens WHERE user_id=?',[$uid])->fetchAll(),'session_version'=>(int)$u['session_version']]);
 $a=body();if($action==='obs_revoke_token'){sql('DELETE FROM obs_tokens WHERE id=? AND user_id=?',[(int)($a['id']??0),$uid]);output(['ok'=>true]);}
 throttle('obs-token:'.$uid,10,900);if(!password_verify($a['password']??'',$u['password']))fail('Current password is incorrect.',403);
 $bid=(int)($a['book_id']??0);$book=book_access($bid,$uid,true);if((int)$book['user_id']!==$uid)fail('Only your own notebooks can be connected.',403);
 if((int)sql('SELECT COUNT(*) FROM obs_tokens WHERE user_id=?',[$uid])->fetchColumn()>=20)fail('Maximum 20 connections; revoke old keys first.');
 $token=bin2hex(random_bytes(32));sql('INSERT INTO obs_tokens(user_id,book_id,name,token_hash,session_version,created_at) VALUES(?,?,?,?,?,?)',[$uid,$bid,textfield($a,'name',100)?:'Obsidian',hash('sha256',$token),$u['session_version'],date('c')]);output(['token'=>$token]);
}
function obs_auth(): array {
 obs_schema();$raw=$_SERVER['HTTP_X_CHANG_SYNC_TOKEN']??'';if(!preg_match('/^[a-f0-9]{64}$/D',$raw))fail('Obsidian key required.',401);
 throttle('obs-auth:'.($_SERVER['REMOTE_ADDR']??''),600,60);
 $t=sql('SELECT t.*,u.session_version AS current_version FROM obs_tokens t JOIN users u ON u.id=t.user_id JOIN notebooks b ON b.id=t.book_id AND b.user_id=t.user_id WHERE t.token_hash=?',[hash('sha256',$raw)])->fetch();
 if(!$t||(int)$t['session_version']!==(int)$t['current_version']||!account((int)$t['user_id'])['active'])fail('Key invalid, revoked or account locked.',401);
 sql('UPDATE obs_tokens SET last_used=? WHERE id=?',[date('c'),$t['id']]);return $t;
}
function obs_note(int $id,array $t): array {$n=sql('SELECT * FROM notes WHERE id=? AND user_id=? AND notebook_id=?',[$id,$t['user_id'],$t['book_id']])->fetch();if(!$n)fail('Note outside this connection.',404);return $n;}
function obs_payload(array $n): array {$meta=note_details((int)$n['id']);return ['id'=>(int)$n['id'],'version'=>(int)$n['version'],'title'=>$n['title'],'content'=>$n['content'],'tags'=>$n['tags'],'due_at'=>$meta['due_at'],'checklist'=>json_decode($meta['checklist'],true),'deleted'=>(bool)$n['deleted']];}
function obs_api(string $action,array $t): void {
 $uid=(int)$t['user_id'];$bid=(int)$t['book_id'];
 if($action==='identity')output(['protocol'=>1,'server'=>sql('SELECT identity FROM obs_installation WHERE id=1')->fetchColumn(),'user_id'=>$uid,'book_id'=>$bid,'book_name'=>sql('SELECT name FROM notebooks WHERE id=?',[$bid])->fetchColumn()]);
 if($action==='list'){
  $after=max(0,(int)($_GET['after']??0));$rows=sql('SELECT id,version,deleted FROM notes WHERE user_id=? AND notebook_id=? AND id>? ORDER BY id LIMIT 100',[$uid,$bid,$after])->fetchAll();output(['notes'=>array_map(fn($r)=>['id'=>(int)$r['id'],'version'=>(int)$r['version'],'deleted'=>(bool)$r['deleted']],$rows),'next'=>count($rows)===100?(int)end($rows)['id']:null]);
 }
 if($action==='get')output(['note'=>obs_payload(obs_note((int)($_GET['id']??0),$t))]);
 if($action!=='push')fail('Not found.',404);if($_SERVER['REQUEST_METHOD']!=='POST')fail('POST required.',405);
 $a=body();$request=textfield($a,'request_id',64);if(!preg_match('/^[a-zA-Z0-9-]{16,64}$/D',$request))fail('Invalid request ID.');
 $id=(int)($a['id']??0);$base=(int)($a['version']??0);$title=textfield($a,'title',250)?:'Untitled';
 // Preserve Markdown whitespace exactly, unlike the ordinary text form.
 $content=$a['content']??'';if(!is_string($content)||mb_strlen($content)>300000)fail('Note text too long or invalid.');$tags=textfield($a,'tags',500);$meta=validate_meta($a);$deleted=!empty($a['deleted'])?1:0;
 $hash=hash('sha256',json_encode([$id,$base,$title,$content,$tags,$meta,$deleted],JSON_THROW_ON_ERROR));
 // Serialize retries for this token on shared hosting. The note version still arbitrates other clients.
 $lock=fopen(config()['storage'].'/obs-sync-'.$uid.'-'.$bid.'.lock','c+');if(!$lock||!flock($lock,LOCK_EX))fail('Sync is locked at the moment.',503);
 $prior=sql('SELECT payload_hash,response FROM obs_receipts WHERE user_id=? AND book_id=? AND request_id=?',[$uid,$bid,$request])->fetch();if($prior){if(!hash_equals($prior['payload_hash'],$hash))fail('Request ID belongs to other data.',409);$r=json_decode($prior['response'],true);output(['note'=>['id'=>(int)$r['id'],'version'=>(int)$r['version'],'title'=>$title,'content'=>$content,'tags'=>$tags,'due_at'=>$meta['due_at'],'checklist'=>json_decode($meta['checklist'],true),'deleted'=>(bool)$deleted],'replayed'=>true]);}
 $n=$id?obs_note($id,$t):null;if(!$id&&$base!==0)fail('New notes must use version 0.');
 db()->beginTransaction();try{
  if($n){$s=sql('UPDATE notes SET title=?,content=?,tags=?,deleted=?,version=version+1,updated_at=? WHERE id=? AND version=?',[$title,$content,$tags,$deleted,date('c'),$id,$base]);if(!$s->rowCount()){db()->rollBack();output(['error'=>'Conflict: server version changed.','conflict'=>true,'server'=>obs_payload(obs_note($id,$t))],409);}snapshot_note($n,$uid);}
  else{$id=create_note($uid,['title'=>$title,'content'=>'','tags'=>$tags,'notebook_id'=>$bid]);sql('UPDATE notes SET content=?,deleted=? WHERE id=?',[$content,$deleted,$id]);}
  put_meta($id,$meta);$response=['note'=>obs_payload(obs_note($id,$t))];sql('INSERT INTO obs_receipts VALUES(?,?,?,?,?)',[$uid,$bid,$request,$hash,json_encode(['id'=>$id,'version'=>$response['note']['version']],JSON_THROW_ON_ERROR)]);db()->commit();
 }catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}finally{flock($lock,LOCK_UN);fclose($lock);}output($response);
}
