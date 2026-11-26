<?php
declare(strict_types=1);
require_once __DIR__.'/sender_settings.php';
function upgrade_schema(): void {
    static $ready=false; if($ready)return;
    $id=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INTEGER PRIMARY KEY AUTO_INCREMENT':'INTEGER PRIMARY KEY AUTOINCREMENT';
    $tables=[
      "book_members (book_id INTEGER NOT NULL,user_id INTEGER NOT NULL,role VARCHAR(10) NOT NULL,PRIMARY KEY(book_id,user_id),FOREIGN KEY(book_id) REFERENCES notebooks(id),FOREIGN KEY(user_id) REFERENCES users(id))",
      "note_meta (note_id INTEGER PRIMARY KEY,due_at VARCHAR(30) NOT NULL DEFAULT '',checklist MEDIUMTEXT NOT NULL,FOREIGN KEY(note_id) REFERENCES notes(id))",
      "note_versions (id $id,note_id INTEGER NOT NULL,editor_id INTEGER NOT NULL,snapshot MEDIUMTEXT NOT NULL,created_at VARCHAR(30) NOT NULL,FOREIGN KEY(note_id) REFERENCES notes(id))",
      "saved_searches (id $id,user_id INTEGER NOT NULL,name VARCHAR(100) NOT NULL,query VARCHAR(100) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id))",
      "user_preferences (user_id INTEGER PRIMARY KEY,data MEDIUMTEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id))",
      "attachment_text (attachment_id INTEGER PRIMARY KEY,content MEDIUMTEXT NOT NULL,FOREIGN KEY(attachment_id) REFERENCES attachments(id))",
      "mail_logs (id $id,user_id INTEGER NOT NULL,status VARCHAR(20) NOT NULL,message VARCHAR(500) NOT NULL,created_at VARCHAR(30) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id))"
    ];
    foreach($tables as $t)db()->exec('CREATE TABLE IF NOT EXISTS '.$t.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
    ensure_sender_settings_table();organize_schema();$ready=true;
}
function pref(int $uid): array { $v=sql('SELECT data FROM user_preferences WHERE user_id=?',[$uid])->fetchColumn(); return $v?json_decode($v,true,512,JSON_THROW_ON_ERROR):[]; }
function set_pref(int $uid,array $data): void {
    $tail=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'ON DUPLICATE KEY UPDATE data=VALUES(data)':'ON CONFLICT(user_id) DO UPDATE SET data=excluded.data';
    sql('INSERT INTO user_preferences(user_id,data) VALUES(?,?) '.$tail,[$uid,json_encode($data,JSON_THROW_ON_ERROR)]);
}
function book_access(int $id,int $uid,bool $write=false): array {
    $b=sql('SELECT * FROM notebooks WHERE id=?',[$id])->fetch();
    if(!$b)fail('Notebook not found.',404);
    $role=(int)$b['user_id']===$uid?'owner':sql('SELECT role FROM book_members WHERE book_id=? AND user_id=?',[$id,$uid])->fetchColumn();
    if(!$role)fail('Notebook not found.',404);if($write&&$role==='read')fail('Read permission only.',403);
    return $b+['role'=>$role];
}
function note_details(int $id): array {organize_schema();return sql('SELECT due_at,checklist,due_done FROM note_meta WHERE note_id=?',[$id])->fetch()?:['due_at'=>'','checklist'=>'[]','due_done'=>0];}
function validate_meta(array $a): array {
    $due=textfield($a,'due_at',30); if($due!==''&&(!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/D',$due)||strtotime($due)===false))fail('Invalid reminder time.');
    $items=$a['checklist']??[];if(!is_array($items)||!array_is_list($items)||count($items)>100)fail('Maximum 100 tasks.');
    $list=[];foreach($items as $item){if(!is_array($item))fail('Invalid task.');$text=textfield($item,'text',500);if($text!=='')$list[]=['text'=>$text,'done'=>!empty($item['done'])];}
    $m=['due_at'=>$due,'checklist'=>json_encode($list,JSON_THROW_ON_ERROR)];if(array_key_exists('due_done',$a))$m['due_done']=empty($a['due_done'])?0:1;return $m;
}
function put_meta(int $id,array $meta): void {
    organize_schema();
    $old=sql('SELECT due_at,due_done FROM note_meta WHERE note_id=?',[$id])->fetch();
    // Neue Fälligkeit setzt "erledigt" zurück; sonst bleibt der bisherige Stand, wenn nichts mitgeschickt wird.
    $done=array_key_exists('due_done',$meta)?(int)$meta['due_done']:(($old&&$old['due_at']===$meta['due_at'])?(int)$old['due_done']:0);
    if($meta['due_at']==='')$done=0;
    $tail=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'ON DUPLICATE KEY UPDATE due_at=VALUES(due_at),checklist=VALUES(checklist),due_done=VALUES(due_done)':'ON CONFLICT(note_id) DO UPDATE SET due_at=excluded.due_at,checklist=excluded.checklist,due_done=excluded.due_done';
    sql('INSERT INTO note_meta(note_id,due_at,checklist,due_done) VALUES(?,?,?,?) '.$tail,[$id,$meta['due_at'],$meta['checklist'],$done]);
}
function snapshot_note(array $n,int $uid): void {
    unset($n['attachments']);$n=array_merge($n,note_details((int)$n['id']));
    sql('INSERT INTO note_versions(note_id,editor_id,snapshot,created_at) VALUES(?,?,?,?)',[$n['id'],$uid,json_encode($n,JSON_THROW_ON_ERROR),date('c')]);
    $old=sql('SELECT id FROM note_versions WHERE note_id=? ORDER BY id DESC',[$n['id']])->fetchAll();
    foreach(array_slice($old,50) as $r)sql('DELETE FROM note_versions WHERE id=?',[$r['id']]);
}
function log_mail(int $uid,string $status,string $message): void {
    sql('INSERT INTO mail_logs(user_id,status,message,created_at) VALUES(?,?,?,?)',[$uid,$status,mb_substr($message,0,500),date('c')]);
    $cut=sql('SELECT id FROM mail_logs WHERE user_id=? ORDER BY id DESC LIMIT 1 OFFSET 199',[$uid])->fetchColumn();
    if($cut)sql('DELETE FROM mail_logs WHERE user_id=? AND id<?',[$uid,$cut]);
}
function route_mail_book(int $uid,string $sender): int {
    foreach(pref($uid)['rules']??[] as $r)if($r['sender']===$sender){$b=sql('SELECT id FROM notebooks WHERE id=? AND user_id=?',[$r['book_id'],$uid])->fetchColumn();if($b)return (int)$b;}
    return 0;
}
function code_matches(string $subject,string $key): bool {return str_contains($subject,'[n:'.$key.']');}
function assigned_aliases(int $uid): array {
    $email=sql('SELECT email FROM users WHERE id=?',[$uid])->fetchColumn();$aliases=[];
    foreach(config()['mailboxes']??[] as $m)if(strtolower(trim($m['owner_email']??''))===strtolower($email))foreach($m['recipient_addresses']??[] as $a)$aliases[]=strtolower(trim($a));
    return array_values(array_unique($aliases));
}
function personal_recipient(array $u,string $headers): bool {
    $address=pref((int)$u['id'])['mail_address']??'';if(!$address)return false;
    if(!in_array($address,assigned_aliases((int)$u['id']),true))return false;
    // Only envelope delivery headers; never trust quoted body content.
    $headers=preg_replace('/\r?\n[ \t]+/',' ',$headers);
    preg_match_all('/^(?:Delivered-To|X-Original-To|Envelope-To):\s*(.+)$/mi',$headers,$m);
    foreach($m[1] as $line){preg_match_all('/[a-z0-9.!#$%&\x27*+\/=?^_`{|}~-]+@[a-z0-9.-]+/i',$line,$emails);foreach($emails[0] as $e)if(strtolower($e)===$address)return true;}
    return false;
}
function feature_api(string $action,array $u): void {
    $uid=(int)$u['id'];
    if($action==='feature_settings'){
        $p=pref($uid);$p['mail_key']=$u['mail_key'];$p['searches']=sql('SELECT id,name,query FROM saved_searches WHERE user_id=? ORDER BY id',[$uid])->fetchAll();
        $p['backups']=backup_list($uid);$p['assigned_aliases']=assigned_aliases($uid);output($p);
    }
    if($action==='set_mail_code'){
        $key=textfield(body(),'code',32);if(!preg_match('/^[A-Za-z0-9_-]{4,32}$/D',$key))fail('Please use 4–32 letters, digits, hyphens or underscores.');
        if(strlen($key)<16&&!saved_sender_addresses($uid))fail('For a short code, first save at least one allowed sender address.');
        $lock=fopen(config()['storage'].'/mail-code.lock','c+');if(!$lock||!flock($lock,LOCK_EX))fail('Code could not be saved.',503);
        if(sql('SELECT id FROM users WHERE LOWER(mail_key)=LOWER(?) AND id<>?',[$key,$uid])->fetch())fail('This code is already taken.');
        sql('UPDATE users SET mail_key=? WHERE id=?',[$key,$uid]);flock($lock,LOCK_UN);fclose($lock);output(['mail_key'=>$key]);
    }
    if($action==='save_preferences'){
        $a=body();$p=pref($uid);$address=strtolower(textfield($a,'mail_address',190));
        if($address!==''&&!filter_var($address,FILTER_VALIDATE_EMAIL))fail('Invalid receiving address.');
        if($address!==''&&!in_array($address,assigned_aliases($uid),true))fail('This receiving address must first be assigned to the mailbox in config.php by the administrator.');
        if($address!==''&&!saved_sender_addresses($uid))fail('For a personal receiving address, first save allowed senders.');
        // Personal aliases are bound to this user's configured mailbox owner by the importer.
        $rules=$a['rules']??[];if(!is_array($rules)||count($rules)>20)fail('Maximum 20 rules.');$clean=[];
        foreach($rules as $r){$sender=strtolower(textfield($r,'sender',254));if(!filter_var($sender,FILTER_VALIDATE_EMAIL))fail('Invalid sender address in rule.');$b=book_access((int)($r['book_id']??0),$uid,true);if((int)$b['user_id']!==$uid)fail('Email rules need a notebook of their own.');$clean[]=['sender'=>$sender,'book_id'=>(int)$b['id']];}
        if(!empty($a['mail_nocode'])&&!saved_sender_addresses($uid))fail('To accept emails without a code, first save at least one allowed sender.');
        $p['mail_address']=$address;$p['rules']=$clean;$p['auto_backup']=!empty($a['auto_backup']);$p['mail_nocode']=!empty($a['mail_nocode']);$p['mail_require_auth']=!array_key_exists('mail_require_auth',$a)||!empty($a['mail_require_auth']);set_pref($uid,$p);output(['ok'=>true]);
    }
    if($action==='mail_logs')output(['logs'=>sql('SELECT status,message,created_at FROM mail_logs WHERE user_id=? ORDER BY id DESC LIMIT 100',[$uid])->fetchAll()]);
    if($action==='search_save'){$a=body();$name=textfield($a,'name',100);$query=textfield($a,'query',100);if(!$name||!$query)fail('Name and search text required.');if((int)sql('SELECT COUNT(*) FROM saved_searches WHERE user_id=?',[$uid])->fetchColumn()>=50)fail('Maximum 50 saved searches.');sql('INSERT INTO saved_searches(user_id,name,query) VALUES(?,?,?)',[$uid,$name,$query]);output(['ok'=>true]);}
    if($action==='search_delete'){sql('DELETE FROM saved_searches WHERE id=? AND user_id=?',[(int)(body()['id']??0),$uid]);output(['ok'=>true]);}
    if($action==='members'){$id=(int)($_GET['book_id']??0);$b=book_access($id,$uid);if($b['role']!=='owner')fail('Only the owner manages shares.',403);output(['members'=>sql('SELECT u.id,u.name,u.email,m.role FROM book_members m JOIN users u ON u.id=m.user_id WHERE m.book_id=?',[$id])->fetchAll()]);}
    if($action==='share_book'){
        $a=body();$b=book_access((int)($a['book_id']??0),$uid);if($b['role']!=='owner')fail('Only the owner may share.',403);
        $role=textfield($a,'role',10);if(!in_array($role,['read','write','remove'],true))fail('Invalid permission.');
        $target=sql('SELECT id FROM users WHERE email=?',[strtolower(textfield($a,'email',190))])->fetchColumn();if(!$target||$target==$uid)fail('Please enter the login address of another existing Onota user.');
        db()->beginTransaction();sql('DELETE FROM book_members WHERE book_id=? AND user_id=?',[$b['id'],$target]);if($role!=='remove')sql('INSERT INTO book_members VALUES(?,?,?)',[$b['id'],$target,$role]);db()->commit();output(['ok'=>true]);
    }
    if($action==='history'){
        $n=own_note((int)($_GET['id']??0),$uid);$out=[];
        foreach(sql('SELECT v.id,v.created_at,v.snapshot,u.name AS editor FROM note_versions v LEFT JOIN users u ON u.id=v.editor_id WHERE v.note_id=? ORDER BY v.id DESC',[$n['id']])->fetchAll() as $r){
            $s=json_decode((string)$r['snapshot'],true)?:[];$c=(string)($s['content']??'');
            $out[]=['id'=>$r['id'],'created_at'=>$r['created_at'],'editor'=>$r['editor'],'title'=>(string)($s['title']??''),'preview'=>mb_substr($c,0,300),'chars'=>mb_strlen($c)];
        }
        output(['versions'=>$out]);
    }
    if($action==='history_get'){
        $n=own_note((int)($_GET['id']??0),$uid);$r=sql('SELECT snapshot FROM note_versions WHERE id=? AND note_id=?',[(int)($_GET['version_id']??0),$n['id']])->fetchColumn();if(!$r)fail('Version not found.',404);
        $s=json_decode((string)$r,true)?:[];output(['title'=>(string)($s['title']??''),'content'=>(string)($s['content']??''),'tags'=>(string)($s['tags']??'')]);
    }
    if($action==='restore_version'){
        $a=body();$n=own_note((int)($a['id']??0),$uid,true);$v=sql('SELECT snapshot FROM note_versions WHERE id=? AND note_id=?',[(int)($a['version_id']??0),$n['id']])->fetchColumn();if(!$v)fail('Version not found.',404);$v=json_decode($v,true,512,JSON_THROW_ON_ERROR);
        db()->beginTransaction();$s=sql('UPDATE notes SET title=?,content=?,tags=?,version=version+1,updated_at=? WHERE id=? AND version=?',[$v['title'],$v['content'],$v['tags'],date('c'),$n['id'],(int)($a['version']??0)]);
        if(!$s->rowCount()){db()->rollBack();fail('The note was changed in the meantime. Please reload.',409);}snapshot_note($n,$uid);put_meta((int)$n['id'],['due_at'=>$v['due_at']??'','checklist'=>$v['checklist']??'[]']);db()->commit();output(['ok'=>true]);
    }
    if($action==='ocr_save'){
        $a=body();$f=sql('SELECT * FROM attachments WHERE id=?',[(int)($a['id']??0)])->fetch();if(!$f)fail('Attachment not found.',404);own_note((int)$f['note_id'],$uid,true);$text=textfield($a,'text',300000);
        $tail=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'ON DUPLICATE KEY UPDATE content=VALUES(content)':'ON CONFLICT(attachment_id) DO UPDATE SET content=excluded.content';sql('INSERT INTO attachment_text VALUES(?,?) '.$tail,[$f['id'],$text]);output(['ok'=>true]);
    }
    if($action==='backup_now'){throttle('backup:'.$uid,5,3600);$file=make_backup($uid);output(['ok'=>true,'file'=>$file]);}
    if($action==='backup_download'){
        $file=$_GET['file']??'';if(!preg_match('/^backup-\d{8}-\d{6}-[a-f0-9]{8}\.json$/D',$file))fail('Invalid file name.');$path=backup_dir($uid).'/'.$file;if(!is_file($path))fail('Backup not found.',404);
        header('Content-Type: application/json');header('Content-Disposition: attachment; filename="'.$file.'"');readfile($path);exit;
    }
    if($action==='backup_restore'){
        throttle('restore:'.$uid,3,3600);$f=$_FILES['file']??null;if(!$f||$f['error']!==UPLOAD_ERR_OK||!is_uploaded_file($f['tmp_name']))fail('Backup upload failed.');if($f['size']>64*1024*1024)fail('Backup too large. Maximum 64 MB.');
        restore_backup($uid,json_decode(file_get_contents($f['tmp_name']),true,512,JSON_THROW_ON_ERROR));output(['ok'=>true]);
    }
}
require_once __DIR__.'/backups.php';
