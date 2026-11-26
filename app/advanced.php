<?php
declare(strict_types=1);
function advanced_schema(): void {
 static $done=false;if($done)return;
 $id=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INTEGER PRIMARY KEY AUTO_INCREMENT':'INTEGER PRIMARY KEY AUTOINCREMENT';
 $tables=[
 "account_state (user_id INTEGER PRIMARY KEY,role VARCHAR(10) NOT NULL,active INTEGER NOT NULL DEFAULT 1,FOREIGN KEY(user_id) REFERENCES users(id))",
 "account_links (id $id,token_hash VARCHAR(64) NOT NULL UNIQUE,kind VARCHAR(10) NOT NULL,email VARCHAR(190) NOT NULL,name VARCHAR(100) NOT NULL,user_id INTEGER NULL,expires_at INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0,created_by INTEGER NOT NULL)",
 "account_audit (id $id,actor_id INTEGER NOT NULL,event VARCHAR(30) NOT NULL,target VARCHAR(190) NOT NULL,created_at VARCHAR(30) NOT NULL)",
 "note_links (from_id INTEGER NOT NULL,to_id INTEGER NOT NULL,PRIMARY KEY(from_id,to_id),FOREIGN KEY(from_id) REFERENCES notes(id),FOREIGN KEY(to_id) REFERENCES notes(id))",
 "sync_receipts (user_id INTEGER NOT NULL,request_id VARCHAR(64) NOT NULL,note_id INTEGER NOT NULL,version INTEGER NOT NULL,payload_hash VARCHAR(64) NOT NULL,created_at VARCHAR(30) NOT NULL,PRIMARY KEY(user_id,request_id))",
 "capture_receipts (user_id INTEGER NOT NULL,request_id VARCHAR(64) NOT NULL,note_id INTEGER NOT NULL,payload_hash VARCHAR(64) NOT NULL,PRIMARY KEY(user_id,request_id))",
 "mail_duplicates (user_id INTEGER NOT NULL,content_hash VARCHAR(64) NOT NULL,note_id INTEGER NOT NULL,PRIMARY KEY(user_id,content_hash))"
 ];foreach($tables as $t)db()->exec('CREATE TABLE IF NOT EXISTS '.$t.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
 $first=(int)sql('SELECT MIN(id) FROM users')->fetchColumn();
 $insert=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INSERT IGNORE':'INSERT OR IGNORE';
 sql($insert." INTO account_state(user_id,role,active) SELECT id,CASE WHEN id=? THEN 'admin' ELSE 'member' END,1 FROM users",[$first]);$done=true;
}
function account(int $uid): array {advanced_schema();return sql('SELECT role,active FROM account_state WHERE user_id=?',[$uid])->fetch()?:['role'=>'member','active'=>0];}
function require_admin(array $u,bool $verify=false,array $a=[]): void {if(account((int)$u['id'])['role']!=='admin')fail('Administrator rights required.',403);if($verify){throttle('admin:'.$u['id'],20,900);if(!password_verify($a['current_password']??'',$u['password']))fail('Current administrator password is incorrect.',403);}}
function audit_account(int $uid,string $event,string $target): void {sql('INSERT INTO account_audit(actor_id,event,target,created_at) VALUES(?,?,?,?)',[$uid,$event,$target,date('c')]);}
function canonical_url(string $url): string {
 $p=parse_url(trim($url));if(!$p||!isset($p['scheme'],$p['host'])||!in_array(strtolower($p['scheme']),['http','https'],true)||isset($p['user'])||isset($p['pass']))return '';
 $scheme=strtolower($p['scheme']);$host=strtolower($p['host']);$port=$p['port']??null;
 return $scheme.'://'.$host.(($port&&!(($scheme==='https'&&$port===443)||($scheme==='http'&&$port===80)))?':'.$port:'').($p['path']??'/').(isset($p['query'])?'?'.$p['query']:'').(isset($p['fragment'])?'#'.$p['fragment']:'');
}
function duplicate_url(int $uid,string $url): ?array {
 $key=canonical_url($url);if($key==='')return null;
 foreach(sql("SELECT id,title,source_url FROM notes WHERE user_id=? AND deleted=0 AND source_url<>''",[$uid])->fetchAll() as $n)if(canonical_url($n['source_url'])===$key)return ['id'=>(int)$n['id'],'title'=>$n['title']];return null;
}
function mail_content_hash(string $subject,string $content,array $files): string {
 $title=preg_replace('/^(?:(?:re|fw|fwd|wg|aw):\s*)+/iu','',trim($subject));
 $hashes=array_map(fn($f)=>hash('sha256',$f['bytes']),$files);sort($hashes);
 return hash('sha256',mb_strtolower($title)."\n".str_replace(["\r\n","\r"],"\n",trim($content))."\n".implode('|',$hashes));
}
function readable_note(int $id,int $uid): bool {return (bool)sql('SELECT n.id FROM notes n WHERE n.id=? AND n.deleted=0 AND (n.user_id=? OR n.notebook_id IN (SELECT book_id FROM book_members WHERE user_id=?))',[$id,$uid,$uid])->fetchColumn();}
function packed_note(int $id,int $uid): array {$n=own_note($id,$uid);$n=array_merge($n,note_details($id));$n['checklist']=json_decode($n['checklist'],true);$n['attachments']=sql('SELECT id,filename,mime,size FROM attachments WHERE note_id=?',[$id])->fetchAll();return $n;}
function reset_mail_enabled(): bool {return (config()['password_reset_mail']??true)!==false&&function_exists('mail');}
function reset_mail_sender(): string {
 $from=(string)(config()['mail_from']??'');if($from===''){$host=strtolower((string)parse_url(config()['base_url'],PHP_URL_HOST));$from='noreply@'.preg_replace('/^www\./','',$host);}
 return (filter_var($from,FILTER_VALIDATE_EMAIL)&&preg_match('/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$/D',$from))?$from:'';
}
function send_reset_mail(string $email,string $name,string $url): bool {
 $from=reset_mail_sender();if($from===''||!preg_match('/^[^\r\n]+$/D',$email))return false;
 $text="Hello ".str_replace(["\r","\n"],' ',$name).",\n\nA password reset was requested for your Onota account.\nUse this link to set a new password (valid for one hour, can only be used once):\n\n".$url."\n\nIf you did not request this, please ignore this email. Your current password stays valid.\n\nOnota\n";
 $headers=['From'=>'Onota <'.$from.'>','MIME-Version'=>'1.0','Content-Type'=>'text/plain; charset=UTF-8','Content-Transfer-Encoding'=>'8bit','Auto-Submitted'=>'auto-generated'];
 return @mail($email,mb_encode_mimeheader('Onota: Reset password','UTF-8','Q'),$text,$headers,'-f'.$from);
}
function request_password_reset(): never {
 advanced_schema();$generic=['ok'=>true,'message'=>'If an active account with this address exists, a reset link has been sent. It is valid for one hour.'];
 throttle('reset-ip:'.($_SERVER['REMOTE_ADDR']??''),5,900);$a=body();$email=strtolower(textfield($a,'email',190));
 if(!filter_var($email,FILTER_VALIDATE_EMAIL))fail('Please enter a valid email address.');
 if(!reset_mail_enabled())fail('Reset by email is not set up. Please ask an administrator for a password link.',503);
 throttle('reset-mail:'.$email,3,3600);
 $u=sql('SELECT id,name,email FROM users WHERE email=?',[$email])->fetch();
 if(!$u||!account((int)$u['id'])['active'])output($generic);
 $token=bin2hex(random_bytes(32));$expires=time()+3600;db()->beginTransaction();
 sql("UPDATE account_links SET used=1 WHERE email=? AND kind='reset'",[$email]);
 sql("INSERT INTO account_links(token_hash,kind,email,name,user_id,expires_at,created_by) VALUES(?,'reset',?,?,?,?,?)",[hash('sha256',$token),$email,$u['name'],$u['id'],$expires,$u['id']]);
 audit_account((int)$u['id'],'reset_requested',$email);db()->commit();
 if(!send_reset_mail($email,$u['name'],rtrim(config()['base_url'],'/').'/join.html#'.$token)){sql('UPDATE account_links SET used=1 WHERE token_hash=?',[hash('sha256',$token)]);error_log('Onota: password email could not be sent.');}
 output($generic);
}
function public_account_api(string $action): void {
 if($action==='request_reset')request_password_reset();
 if($action!=='redeem_link')return;require_once __DIR__.'/google.php';google_schema();advanced_schema();throttle('redeem:'.($_SERVER['REMOTE_ADDR']??''),12,900);$a=body();$token=textfield($a,'token',100);$password=$a['password']??'';if(!is_string($password)||strlen($password)<12||strlen($password)>200)fail('Password: 12–200 characters.');
 $hash=hash('sha256',$token);db()->beginTransaction();
 $row=sql('SELECT * FROM account_links WHERE token_hash=? AND used=0 AND expires_at>?',[$hash,time()])->fetch();
 if(!$row){db()->rollBack();fail('Link invalid, expired or already used.');}
 $claim=sql('UPDATE account_links SET used=1 WHERE id=? AND used=0',[$row['id']]);if(!$claim->rowCount()){db()->rollBack();fail('Link already used.');}
 if($row['kind']==='invite'){
  if(sql('SELECT id FROM users WHERE email=?',[$row['email']])->fetchColumn()){db()->rollBack();fail('Account already exists.');}
  add_user($row['name'],$row['email'],$password);$new=(int)sql('SELECT id FROM users WHERE email=?',[$row['email']])->fetchColumn();sql("INSERT INTO account_state VALUES(?,'member',1)",[$new]);
 }else{
  $state=sql('SELECT active FROM account_state WHERE user_id=?',[$row['user_id']])->fetchColumn();if(!$state){db()->rollBack();fail('Account is deactivated.',403);}
  sql('UPDATE users SET password=?,session_version=session_version+1,clip_hash=NULL WHERE id=?',[password_hash($password,PASSWORD_DEFAULT),$row['user_id']]);
  sql('DELETE FROM google_accounts WHERE user_id=?',[$row['user_id']]);
 }
 sql('UPDATE account_links SET used=1 WHERE email=? AND kind=?',[$row['email'],$row['kind']]);audit_account((int)$row['created_by'],$row['kind'].'_redeemed',$row['email']);db()->commit();output(['ok'=>true]);
}
function advanced_api(string $action,array $u): void {
 advanced_schema();$uid=(int)$u['id'];
 if($action==='capture'){
  $a=$_POST;$request=textfield($a,'request_id',64);if(!preg_match('/^[a-zA-Z0-9-]{16,64}$/D',$request))fail('Invalid import ID.');
  foreach(['title'=>250,'content'=>300000,'tags'=>500,'source_url'=>4000] as $key=>$max)$a[$key]=textfield($a,$key,$max);
  if($a['source_url']!==''&&canonical_url($a['source_url'])==='')fail('Invalid web address.');
  $meta=validate_meta(['due_at'=>$a['due_at']??'','checklist'=>isset($a['checklist'])?json_decode($a['checklist'],true,512,JSON_THROW_ON_ERROR):[]]);
  $bid=(int)($a['notebook_id']??0);$b=book_access($bid,$uid,true);$files=[];$total=0;$hashes=[];
  $input=$_FILES['files']??null;if($input){if(!is_array($input['name'])||count($input['name'])>5)fail('At most five files.');foreach($input['name'] as $i=>$name){if($input['error'][$i]!==UPLOAD_ERR_OK||!is_uploaded_file($input['tmp_name'][$i]))fail('File transfer failed.');$bytes=file_get_contents($input['tmp_name'][$i]);$total+=strlen($bytes);if(strlen($bytes)>config()['max_upload_bytes']||$total>20*1024*1024)fail('At most 10 MB per file, 20 MB in total.',413);$mime=(new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);if(!in_array($mime,['application/pdf','image/jpeg','image/png','image/webp','image/gif','text/plain'],true))fail('Only PDF, images and text files.');$files[]=['name'=>$name,'bytes'=>$bytes];$hashes[]=[$name,hash('sha256',$bytes)];}}
  $hash=hash('sha256',json_encode([$bid,$a['title'],$a['content'],$a['tags'],$a['source_url'],$hashes,$meta],JSON_THROW_ON_ERROR));$prior=sql('SELECT * FROM capture_receipts WHERE user_id=? AND request_id=?',[$uid,$request])->fetch();if($prior){if($prior['payload_hash']!==$hash)fail('This import ID has already been used.',409);output(['id'=>(int)$prior['note_id'],'replayed'=>true]);}
  if($a['source_url']!==''&&empty($a['allow_duplicate'])){$dup=duplicate_url($uid,$a['source_url']);if($dup)output(['duplicate'=>true,'id'=>$dup['id'],'title'=>$dup['title']],409);}
  $created=[];db()->beginTransaction();try{$id=create_note($uid,$a);put_meta($id,$meta);foreach($files as $f)$created[]=store_file($id,(int)$b['user_id'],$f['name'],$f['bytes']);sql('INSERT INTO capture_receipts VALUES(?,?,?,?)',[$uid,$request,$id,$hash]);db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();foreach($created as $key)@unlink(config()['storage'].'/'.$key);throw $e;}output(['id'=>$id],201);
 }
 if($action==='admin_users'){require_admin($u);output(['users'=>sql('SELECT u.id,u.name,u.email,s.role,s.active FROM users u JOIN account_state s ON s.user_id=u.id ORDER BY u.id')->fetchAll(),'invitations'=>sql("SELECT id,email,name,expires_at FROM account_links WHERE kind='invite' AND used=0 AND expires_at>?",[time()])->fetchAll(),'audit'=>sql('SELECT event,target,created_at FROM account_audit ORDER BY id DESC LIMIT 50')->fetchAll()]);}
 if($action==='admin_link'){
  $a=body();require_admin($u,true,$a);$kind=textfield($a,'kind',10);if(!in_array($kind,['invite','reset'],true))fail('Invalid action.');
  $email=strtolower(textfield($a,'email',190));$name=textfield($a,'name',100);if(!filter_var($email,FILTER_VALIDATE_EMAIL))fail('Invalid email address.');$target=sql('SELECT id,name FROM users WHERE email=?',[$email])->fetch();
  if($kind==='invite'&&($target||$name===''))fail('Name required; the account must not exist yet.');if($kind==='reset'&&(!$target||!account((int)$target['id'])['active']))fail('No active account found.');
  $token=bin2hex(random_bytes(32));$expires=time()+($kind==='invite'?7*86400:3600);db()->beginTransaction();sql('UPDATE account_links SET used=1 WHERE email=? AND kind=?',[$email,$kind]);
  sql('INSERT INTO account_links(token_hash,kind,email,name,user_id,expires_at,created_by) VALUES(?,?,?,?,?,?,?)',[hash('sha256',$token),$kind,$email,$target['name']??$name,$target['id']??null,$expires,$uid]);audit_account($uid,$kind.'_created',$email);db()->commit();
  output(['url'=>rtrim(config()['base_url'],'/').'/join.html#'.$token,'expires_at'=>$expires]);
 }
 if($action==='admin_revoke'){ $a=body();require_admin($u,true,$a);sql('UPDATE account_links SET used=1 WHERE id=?',[(int)($a['id']??0)]);audit_account($uid,'link_revoked',(string)($a['id']??0));output(['ok'=>true]); }
 if($action==='admin_update'){
  $a=body();require_admin($u,true,$a);$id=(int)($a['id']??0);if($id===$uid)fail('Do not change your own administrator account here.');$role=textfield($a,'role',10);if(!in_array($role,['admin','member'],true))fail('Invalid role.');$active=!empty($a['active'])?1:0;
  $lock=fopen(config()['storage'].'/accounts.lock','c+');if(!$lock||!flock($lock,LOCK_EX))fail('Administration is locked at the moment.',503);
  if(!sql('SELECT id FROM users WHERE id=?',[$id])->fetchColumn())fail('Account not found.',404);
  if(($role!=='admin'||!$active)&&!(int)sql("SELECT COUNT(*) FROM account_state WHERE role='admin' AND active=1 AND user_id<>?",[$id])->fetchColumn())fail('At least one active administrator must remain.');
  db()->beginTransaction();sql('UPDATE account_state SET role=?,active=? WHERE user_id=?',[$role,$active,$id]);sql('UPDATE users SET session_version=session_version+1,clip_hash=NULL WHERE id=?',[$id]);sql('UPDATE account_links SET used=1 WHERE user_id=?',[$id]);audit_account($uid,'account_updated',(string)$id);db()->commit();flock($lock,LOCK_UN);fclose($lock);output(['ok'=>true]);
 }
 if($action==='linked_notes'){
  $id=(int)($_GET['id']??0);own_note($id,$uid);$links=[];foreach(sql('SELECT from_id,to_id FROM note_links WHERE from_id=? OR to_id=?',[$id,$id])->fetchAll() as $r){$other=(int)($r['from_id']==$id?$r['to_id']:$r['from_id']);if(readable_note($other,$uid)){$n=sql('SELECT id,title FROM notes WHERE id=?',[$other])->fetch();$links[]=$n+['outgoing'=>$r['from_id']==$id];}}output(['links'=>$links]);
 }
 if($action==='link_note'||$action==='unlink_note'){
  $a=body();$id=(int)($a['id']??0);$to=(int)($a['target_id']??0);own_note($id,$uid,true);own_note($to,$uid);if($id===$to)fail('A note cannot be linked to itself.');
  if($action==='unlink_note')sql('DELETE FROM note_links WHERE from_id=? AND to_id=?',[$id,$to]);else{$ins=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INSERT IGNORE':'INSERT OR IGNORE';sql($ins.' INTO note_links VALUES(?,?)',[$id,$to]);}output(['ok'=>true]);
 }
 if($action==='duplicates')output(['match'=>duplicate_url($uid,textfield($_GET,'url',4000))]);
 if($action==='offline_note'){
  $n=packed_note((int)($_GET['id']??0),$uid);if((int)$n['user_id']!==$uid||$n['deleted'])fail('Only save your own active notes offline.',403);$n['attachments']=[];output(['note'=>$n,'user'=>['id'=>$uid,'name'=>$u['name'],'email'=>$u['email']]]);
 }
 if($action==='sync_note'){
  $a=body();$request=textfield($a,'request_id',64);if(!preg_match('/^[a-zA-Z0-9-]{16,64}$/D',$request))fail('Invalid sync ID.');$id=(int)($a['id']??0);$n=own_note($id,$uid,true);if((int)$n['user_id']!==$uid||$n['deleted'])fail('Offline note is no longer available.',403);
  $meta=validate_meta($a);$title=textfield($a,'title',250)?:'Untitled';$content=textfield($a,'content',300000);$tags=textfield($a,'tags',500);$payload=hash('sha256',json_encode([$id,(int)($a['version']??0),$title,$content,$tags,$meta],JSON_THROW_ON_ERROR));
  $receipt=sql('SELECT * FROM sync_receipts WHERE user_id=? AND request_id=?',[$uid,$request])->fetch();if($receipt){if($receipt['payload_hash']!==$payload)fail('Sync ID already used for different data.',409);output(['ok'=>true,'version'=>(int)$receipt['version'],'replayed'=>true]);}
  db()->beginTransaction();$s=sql('UPDATE notes SET title=?,content=?,tags=?,version=version+1,updated_at=? WHERE id=? AND version=?',[$title,$content,$tags,date('c'),$id,(int)($a['version']??0)]);
  if(!$s->rowCount()){db()->rollBack();output(['error'=>'Conflict: the server version was changed. Both versions are kept.','conflict'=>true,'server'=>packed_note($id,$uid)],409);}
  snapshot_note($n,$uid);put_meta($id,$meta);$version=(int)$a['version']+1;sql('INSERT INTO sync_receipts VALUES(?,?,?,?,?,?)',[$uid,$request,$id,$version,$payload,date('c')]);db()->commit();output(['ok'=>true,'version'=>$version]);
 }
}
