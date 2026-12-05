<?php
require dirname(__DIR__).'/app/core.php';
require_once dirname(__DIR__).'/app/sender_settings.php';
require_once dirname(__DIR__).'/app/google.php';
require_once dirname(__DIR__).'/app/claude.php';
require_once dirname(__DIR__).'/app/search.php';
security();
try {
    $action=$_GET['action']??'me'; $method=$_SERVER['REQUEST_METHOD'];
    $write=['claude_config','claude_models','claude_run','favorite','google_unlink','login','logout','create','save','notebook','notebook_update','notebook_delete','reminder_done','upload','rotate_token','revoke_token','password','rotate_mail','clip','save_mail_senders','set_mail_code','save_preferences','search_save','search_delete','share_book','restore_version','ocr_save','backup_now','backup_restore','redeem_link','request_reset','discard_draft','purge_note','empty_trash','admin_link','admin_revoke','admin_update','link_note','unlink_note','sync_note','capture','obs_create_token','obs_revoke_token','note_send','notes_bulk','notes_export','mailbox_save','mailbox_test','mailbox_remove'];
    if(in_array($action,$write,true) && $method!=='POST') fail('POST required.',405);
    if($method==='POST' && !($action==='clip' && isset($_SERVER['HTTP_X_CHANG_TOKEN']))) csrf();
    if($action==='google_status') {
        $linked=null;
        if(isset($_SESSION['uid'])){$gu=current_user();google_schema();$linked=sql('SELECT email FROM google_accounts WHERE user_id=?',[$gu['id']])->fetchColumn()?:null;}
        $notice=$_SESSION['google_notice']??'';unset($_SESSION['google_notice']);
        output(['enabled'=>google_config()!==null,'linked_email'=>$linked,'notice'=>$notice,'csrf'=>$_SESSION['csrf']]);
    }
    if($action==='google_unlink') {
        $gu=current_user();$a=body();throttle('google-unlink:'.$gu['id'],10);
        if(!is_string($a['password']??null)||!password_verify($a['password'],$gu['password']))fail('Onota password is incorrect.');
        google_schema();db()->beginTransaction();
        sql('DELETE FROM google_accounts WHERE user_id=?',[$gu['id']]);
        sql('UPDATE users SET session_version=session_version+1,clip_hash=NULL WHERE id=?',[$gu['id']]);db()->commit();
        $_SESSION['sv']=(int)$gu['session_version']+1;unset($_SESSION['google_flow']);session_regenerate_id(true);output(['ok'=>true]);
    }
    public_account_api($action);
    if($action==='me' && !isset($_SESSION['uid'])) output(['user'=>null,'csrf'=>$_SESSION['csrf']]);
    if($action==='login') {
        throttle('login:'.($_SERVER['REMOTE_ADDR']??''),20); $a=body(); $email=strtolower(textfield($a,'email',190));
        throttle('account:'.$email,30);
        $u=sql('SELECT * FROM users WHERE email=?',[$email])->fetch();
        $valid=password_verify($a['password']??'', $u['password']??'$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.');
        if(!$u||!$valid) fail('Email or password is incorrect.',401);
        if(!account((int)$u['id'])['active'])fail('Account deactivated.',403);
        session_regenerate_id(true); $_SESSION['uid']=$u['id']; $_SESSION['sv']=$u['session_version']; if(($a['remember']??false)===true) remember_set($u); else remember_clear(); output(['ok'=>true]);
    }
    if($action==='logout') {remember_clear();$_SESSION=[];session_destroy();output(['ok'=>true]);}
    $u=current_user(in_array($action,['clip','notebooks'],true)); $uid=(int)$u['id'];
    upgrade_schema();
    claude_api($action,$u);
    obs_web_api($action,$u);
    advanced_api($action,$u);
    feature_api($action,$u);
    organize_api($action,$u);
    lp_api($action,$u);
    mailbox_api($action,$u);
    if($action==='purge_note'||$action==='empty_trash'){
        // Endgültig löschen: nur eigene Notizen, die bereits im Papierkorb liegen; Obsidian-verbundene Notizbücher ausgenommen.
        $ids=$action==='empty_trash'?array_map('intval',sql('SELECT id FROM notes WHERE user_id=? AND deleted=1',[$uid])->fetchAll(PDO::FETCH_COLUMN)):[(int)(body()['id']??0)];
        $count=function(string $q,array $p):int{try{return (int)sql($q,$p)->fetchColumn();}catch(Throwable $e){return 0;}};
        $try=function(string $q,array $p):void{try{sql($q,$p);}catch(PDOException $e){if(!preg_match('/no such table|doesn.t exist/i',$e->getMessage()))throw $e;}};
        $done=0;$kept=0;$files=[];db()->beginTransaction();
        try{foreach($ids as $id){
            $n=sql('SELECT id,notebook_id FROM notes WHERE id=? AND user_id=? AND deleted=1',[$id,$uid])->fetch();if(!$n)continue;
            if($count('SELECT COUNT(*) FROM obs_tokens WHERE book_id=?',[(int)$n['notebook_id']])){$kept++;continue;}
            foreach(sql('SELECT id,storage_key FROM attachments WHERE note_id=?',[$id])->fetchAll() as $f){$files[]=$f['storage_key'];$try('DELETE FROM attachment_text WHERE attachment_id=?',[$f['id']]);}
            foreach(['DELETE FROM attachments WHERE note_id=?','DELETE FROM note_meta WHERE note_id=?','DELETE FROM note_versions WHERE note_id=?','DELETE FROM sync_receipts WHERE note_id=?','DELETE FROM capture_receipts WHERE note_id=?','DELETE FROM mail_duplicates WHERE note_id=?'] as $q)$try($q,[$id]);
            $try('DELETE FROM note_links WHERE from_id=? OR to_id=?',[$id,$id]);
            sql('DELETE FROM notes WHERE id=? AND user_id=? AND deleted=1',[$id,$uid]);$done++;
        }db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        foreach($files as $k)if(preg_match('/^[a-f0-9]{48}$/',$k))@unlink(config()['storage'].'/'.$k);
        if($action==='purge_note'&&!$done)fail($kept?'Notes in notebooks linked to Obsidian stay in the trash.':'Note not found in the trash.',$kept?409:404);
        output(['ok'=>true,'deleted'=>$done,'kept'=>$kept]);
    }
    if($action==='discard_draft'){
        // Entfernt nur eigene, nie gespeicherte, völlig leere Entwürfe ("New note") der letzten 24 Stunden.
        $a=body();$id=(int)($a['id']??0);$n=sql('SELECT * FROM notes WHERE id=? AND user_id=?',[$id,$uid])->fetch();
        if(!$n)output(['ok'=>true,'discarded'=>false]);
        $count=function(string $q,array $p):int{try{return (int)sql($q,$p)->fetchColumn();}catch(Throwable $e){return 0;}};
        $untouched=$n['title']==='New note'&&trim($n['content'])===''&&trim($n['tags'])===''&&(int)$n['version']===1&&!(int)$n['favorite']&&!(int)$n['deleted']&&$n['source']==='manual'&&$n['source_url']===''&&strtotime($n['created_at'])>time()-86400;
        $refs=$count('SELECT COUNT(*) FROM attachments WHERE note_id=?',[$id])+$count('SELECT COUNT(*) FROM note_meta WHERE note_id=?',[$id])+$count('SELECT COUNT(*) FROM note_versions WHERE note_id=?',[$id])+$count('SELECT COUNT(*) FROM note_links WHERE from_id=? OR to_id=?',[$id,$id])+$count('SELECT COUNT(*) FROM obs_tokens WHERE book_id=?',[(int)$n['notebook_id']]);
        if(!$untouched||$refs)output(['ok'=>true,'discarded'=>false]);
        sql('DELETE FROM notes WHERE id=? AND user_id=? AND version=1',[$id,$uid]);output(['ok'=>true,'discarded'=>true]);
    }
    if($action==='me') output(['user'=>['id'=>$uid,'name'=>$u['name'],'email'=>$u['email'],'admin'=>account($uid)['role']==='admin'],'csrf'=>$_SESSION['csrf'],'mail_key'=>$u['mail_key'],'has_clip_token'=>(bool)$u['clip_hash']]);
    if($action==='mail_senders') output(sender_settings_view($u));
    if($action==='save_mail_senders') {
        $a=body();
        if(!isset($a['addresses']) || !is_string($a['addresses'])) fail('Please submit the sender addresses as text.');
        if(!normalize_sender_addresses($a['addresses'])&&(strlen($u['mail_key'])<16||!empty(pref($uid)['mail_address'])))fail('Short code or personal receiving address: keep at least one allowed sender.');
        save_sender_addresses($uid,$a['addresses']);
        output(['ok'=>true]+sender_settings_view($u));
    }
    if($action==='notebooks') { organize_schema();output(['notebooks'=>sql("SELECT b.id,b.name,b.color,b.user_id,CASE WHEN b.user_id=? THEN 'owner' ELSE m.role END AS role,(SELECT COUNT(*) FROM notes x WHERE x.notebook_id=b.id AND x.deleted=0) AS note_count FROM notebooks b LEFT JOIN book_members m ON m.book_id=b.id AND m.user_id=? WHERE b.user_id=? OR m.user_id=? ORDER BY b.id",[$uid,$uid,$uid,$uid])->fetchAll()]); }
    if($action==='notebook') { organize_schema();$a=body();$name=textfield($a,'name',100);if(!$name)fail('Please enter a name.');$color=isset($a['color'])?book_color($a):'';sql('INSERT INTO notebooks(user_id,name,color) VALUES(?,?,?)',[$uid,$name,$color]);output(['id'=>(int)db()->lastInsertId()]); }
    if($action==='list') {
        organize_schema();$q='SELECT notes.id,notes.notebook_id,notes.title,SUBSTR(notes.content,1,180) AS preview,notes.tags,notes.source,notes.favorite,notes.deleted,notes.version,notes.created_at,notes.updated_at,m.due_at,m.due_done,(LENGTH(notes.content)-LENGTH(REPLACE(notes.content,\'- [ ]\',\'\')))/5 AS todo_open,(LENGTH(notes.content)-LENGTH(REPLACE(notes.content,\'- [x]\',\'\')))/5 AS todo_done FROM notes LEFT JOIN note_meta m ON m.note_id=notes.id WHERE (notebook_id IN (SELECT id FROM notebooks WHERE user_id=?) OR notebook_id IN (SELECT book_id FROM book_members WHERE user_id=?)) AND deleted=?';$p=[$uid,$uid,(int)(($_GET['trash']??'0')==='1')];
        if((int)($_GET['book']??0)){$q.=' AND notebook_id=?';$p[]=(int)$_GET['book'];}
        if(($_GET['favorite']??'')==='1') $q.=' AND favorite=1';
        if(($s=trim($_GET['q']??''))!==''){ $q.=' AND (title LIKE ? OR content LIKE ? OR tags LIKE ? OR id IN (SELECT a.note_id FROM attachments a JOIN attachment_text t ON t.attachment_id=a.id WHERE t.content LIKE ?))';foreach(range(1,4) as $_)$p[]='%'.mb_substr($s,0,100).'%'; }
        if(($_GET['due']??'')==='1'){$q.=" AND id IN (SELECT note_id FROM note_meta WHERE due_at<>'' AND due_at<=?)";$p[]=gmdate('Y-m-d\TH:i:s.000\Z');}
        search_constraints($_GET,$q,$p);
        $orders=['updated'=>'notes.favorite DESC, notes.updated_at DESC, notes.id DESC','recent'=>'notes.updated_at DESC, notes.id DESC','created'=>'notes.created_at DESC, notes.id DESC','title'=>'LOWER(notes.title) ASC, notes.id DESC','due'=>"CASE WHEN m.due_at IS NULL OR m.due_at='' THEN 1 ELSE 0 END, m.due_at ASC, notes.id DESC"];$sort=($_GET['sort']??'')?:'updated';if(!isset($orders[$sort]))fail('Invalid sort order.');
        $q.=' ORDER BY '.$orders[$sort].' LIMIT 500'; output(['notes'=>sql($q,$p)->fetchAll()]);
    }
    if($action==='get') { $n=own_note((int)($_GET['id']??0),$uid); $n['attachments']=sql('SELECT id,filename,mime,size FROM attachments WHERE note_id=?',[$n['id']])->fetchAll();$n=array_merge($n,note_details((int)$n['id']));$n['checklist']=json_decode($n['checklist'],true);output(['note'=>$n]); }
    if($action==='create'||$action==='clip'){ $a=body();$url=textfield($a,'source_url',4000);if($url!==''&&empty($a['allow_duplicate'])){$dup=duplicate_url($uid,$url);if($dup)output(['ok'=>true,'id'=>$dup['id'],'duplicate'=>true]);}$shot=$a['screenshot']??'';if(!is_string($shot)||strlen($shot)>800000)fail('Screenshot too large.');if($shot!==''&&(!str_starts_with($shot,'data:image/jpeg;base64,')||base64_decode(substr($shot,23),true)===false||(new finfo(FILEINFO_MIME_TYPE))->buffer(base64_decode(substr($shot,23),true))!=='image/jpeg'))fail('Invalid screenshot.');db()->beginTransaction();$id=create_note($uid,$a,$action==='clip'?'web':'manual');if($shot!=='')attachment($id,(int)own_note($id,$uid)['user_id'],'Webclip.jpg',base64_decode(substr($shot,23),true));db()->commit(); output(['id'=>$id,'ok'=>true],201); }
    if($action==='favorite') {
        $a=body();$n=own_note((int)($a['id']??0),$uid,true);
        if(!isset($a['favorite'])||!in_array($a['favorite'],[0,1],true))fail('Invalid favorite status.');
        db()->beginTransaction();
        $s=sql('UPDATE notes SET favorite=?,version=version+1,updated_at=? WHERE id=? AND version=?',[$a['favorite'],date('c'),$n['id'],(int)($a['version']??0)]);
        if(!$s->rowCount()){db()->rollBack();fail('The note was changed in the meantime. Please reload.',409);}
        snapshot_note($n,$uid);db()->commit();output(['ok'=>true,'version'=>(int)$a['version']+1,'favorite'=>$a['favorite']]);
    }
    if($action==='save') {
        $a=body();$n=own_note((int)($a['id']??0),$uid,true);$book=(int)($a['notebook_id']??$n['notebook_id']);notebook($book,$uid);
        if($book!=(int)$n['notebook_id']&&($n['role']!=='owner'||(int)book_access($book,$uid,true)['user_id']!==$uid))fail('Only move between your own notebooks.',403);
        $meta=validate_meta($a);$title=textfield($a,'title',250)?:'Untitled';$content=textfield($a,'content',300000);$tags=textfield($a,'tags',500);
        db()->beginTransaction();
        $s=sql('UPDATE notes SET title=?,content=?,tags=?,notebook_id=?,favorite=?,deleted=?,version=version+1,updated_at=? WHERE id=? AND version=?',[$title,$content,$tags,$book,!empty($a['favorite'])?1:0,!empty($a['deleted'])?1:0,date('c'),$n['id'],(int)($a['version']??0)]);
        if(!$s->rowCount()){db()->rollBack();fail('This note was changed in the meantime. Copy your text and reload the note.',409);}
        snapshot_note($n,$uid);put_meta((int)$n['id'],$meta);db()->commit();output(['ok'=>true,'version'=>(int)$a['version']+1]);
    }
    if($action==='upload') {
        $n=own_note((int)($_POST['note_id']??0),$uid,true);$f=$_FILES['file']??null;
        if(!$f||$f['error']!==UPLOAD_ERR_OK||!is_uploaded_file($f['tmp_name'])) fail('Upload failed. Check the file size and the PHP upload limit.');
        if($f['size']>config()['max_upload_bytes']) fail('File too large (maximum 10 MB).',413);
        attachment((int)$n['id'],(int)$n['user_id'],$f['name'],file_get_contents($f['tmp_name']));$aid=(int)db()->lastInsertId();output(['ok'=>true,'id'=>$aid,'filename'=>basename(str_replace('\\','/',$f['name'])),'mime'=>(string)sql('SELECT mime FROM attachments WHERE id=?',[$aid])->fetchColumn()]);
    }
    if($action==='download') {
        $f=sql('SELECT * FROM attachments WHERE id=?',[(int)($_GET['id']??0)])->fetch();if(!$f)fail('File not found.',404);
        own_note((int)$f['note_id'],$uid);
        if(($_GET['inline']??'')==='1'&&in_array($f['mime'],['image/jpeg','image/png','image/webp','image/gif'],true)){
               // Bilder im Text: als Bild ausliefern, ohne ausführbare Inhalte, eine Stunde zwischenspeichern
               header('Content-Type: '.$f['mime']);header('Content-Disposition: inline; filename="image"');header("Content-Security-Policy: default-src 'none'; sandbox");header('Cache-Control: private, max-age=3600');header('Content-Length: '.$f['size']);readfile(config()['storage'].'/'.$f['storage_key']);exit;
           }
           header('Content-Type: application/octet-stream'); header('Content-Disposition: attachment; filename="download"; filename*=UTF-8\'\''.rawurlencode($f['filename'])); header('Content-Length: '.$f['size']);readfile(config()['storage'].'/'.$f['storage_key']);exit;
    }
    if($action==='rotate_token'){$token=bin2hex(random_bytes(32));sql('UPDATE users SET clip_hash=? WHERE id=?',[hash('sha256',$token),$uid]);output(['token'=>$token]);}
    if($action==='revoke_token'){sql('UPDATE users SET clip_hash=NULL WHERE id=?',[$uid]);output(['ok'=>true]);}
    if($action==='rotate_mail'){$key=bin2hex(random_bytes(16));sql('UPDATE users SET mail_key=? WHERE id=?',[$key,$uid]);output(['mail_key'=>$key]);}
    if($action==='password') { $a=body();throttle('password:'.$uid,10);if(!password_verify($a['current']??'',$u['password']))fail('Current password is incorrect.');$pw=$a['password']??'';if(!is_string($pw)||strlen($pw)<12||strlen($pw)>200)fail('Please use 12 to 200 characters.');sql('UPDATE users SET password=?,session_version=session_version+1,clip_hash=NULL WHERE id=?',[password_hash($pw,PASSWORD_DEFAULT),$uid]);$_SESSION['sv']=(int)$u['session_version']+1;session_regenerate_id(true);output(['ok'=>true]); }
    if($action==='export') {header('Content-Type: application/json; charset=utf-8');header('Content-Disposition: attachment; filename="onota-notes.json"');echo json_encode(['format'=>'chang-1','exported_at'=>date('c'),'notebooks'=>sql('SELECT id,name FROM notebooks WHERE user_id=?',[$uid])->fetchAll(),'notes'=>sql('SELECT * FROM notes WHERE user_id=?',[$uid])->fetchAll(),'attachments_metadata'=>sql('SELECT id,note_id,filename,mime,size FROM attachments WHERE user_id=?',[$uid])->fetchAll()],JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
    fail('Not found.',404);
} catch(RuntimeException $e) { if(db()->inTransaction())db()->rollBack(); if($e instanceof PDOException){error_log('Onota database error: '.$e->getCode());fail('Database not available. Please check the setup.',500);} fail($e->getMessage()); }
catch(Throwable $e){if(db()->inTransaction())db()->rollBack();error_log('Onota error: '.get_class($e));fail('The request could not be processed.',500);}
