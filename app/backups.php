<?php
declare(strict_types=1);
function backup_dir(int $uid): string {$dir=config()['storage'].'/backups/'.$uid;if(!is_dir($dir)&&!mkdir($dir,0700,true)&&!is_dir($dir))throw new RuntimeException('Backup folder not writable.');return $dir;}
function backup_list(int $uid): array {$files=glob(backup_dir($uid).'/backup-*.json')?:[];rsort($files);return array_map(fn($p)=>['file'=>basename($p),'size'=>filesize($p)],$files);}
function backup_payload(int $uid): array {
    $data=['format'=>'chang-backup-2','created_at'=>date('c'),'notebooks'=>sql('SELECT id,name FROM notebooks WHERE user_id=?',[$uid])->fetchAll(),'notes'=>sql('SELECT * FROM notes WHERE user_id=?',[$uid])->fetchAll(),'searches'=>sql('SELECT name,query FROM saved_searches WHERE user_id=?',[$uid])->fetchAll(),'attachments'=>[],'meta'=>[],'versions'=>[]];$size=0;
    foreach($data['notes'] as $n){$data['meta'][]=['note_id'=>$n['id']]+note_details((int)$n['id']);foreach(sql('SELECT snapshot,created_at FROM note_versions WHERE note_id=?',[$n['id']])->fetchAll() as $v)$data['versions'][]=['note_id'=>$n['id']]+$v;}
    foreach(sql('SELECT a.*,t.content AS extracted FROM attachments a JOIN notes n ON n.id=a.note_id LEFT JOIN attachment_text t ON t.attachment_id=a.id WHERE n.user_id=?',[$uid])->fetchAll() as $f){
        $path=config()['storage'].'/'.$f['storage_key'];if(!is_file($path))throw new RuntimeException('An attachment file is missing. Backup was not created.');$size+=filesize($path);if($size>40*1024*1024)throw new RuntimeException('Attachments over 40 MB: please also use a full web space/database backup.');
        $data['attachments'][]=['note_id'=>$f['note_id'],'filename'=>$f['filename'],'mime'=>$f['mime'],'data'=>base64_encode(file_get_contents($path)),'extracted'=>$f['extracted']??''];
    }
    $data['links']=sql('SELECT l.from_id,l.to_id FROM note_links l JOIN notes a ON a.id=l.from_id JOIN notes b ON b.id=l.to_id WHERE a.user_id=? AND b.user_id=?',[$uid,$uid])->fetchAll();
    return $data;
}
function make_backup(int $uid): string {
    $dir=backup_dir($uid);$lock=fopen($dir.'/backup.lock','c+');if(!$lock||!flock($lock,LOCK_EX|LOCK_NB))throw new RuntimeException('A backup is already running.');
    try{
        db()->beginTransaction();try{$data=backup_payload($uid);$json=json_encode($data,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        if(strlen($json)>64*1024*1024)throw new RuntimeException('Backup over 64 MB. Please use a web space/database backup.');
        $name='backup-'.gmdate('Ymd-His').'-'.bin2hex(random_bytes(4)).'.json';$tmp=$dir.'/'.$name.'.tmp';
        if(file_put_contents($tmp,$json,LOCK_EX)===false)throw new RuntimeException('Backup could not be written.');chmod($tmp,0600);
        if(!rename($tmp,$dir.'/'.$name))throw new RuntimeException('Backup could not be completed.');
        foreach(array_slice(backup_list($uid),7) as $old)unlink($dir.'/'.$old['file']);
        return $name;
    }finally{flock($lock,LOCK_UN);fclose($lock);}
}
function restore_backup(int $uid,array $data): void {
    if(($data['format']??'')!=='chang-backup-2')fail('Not a valid Onota backup.');
    foreach(['notebooks','notes','attachments','meta','versions','searches'] as $key)if(!isset($data[$key])||!is_array($data[$key]))fail('Incomplete backup.');
    if(count($data['notes'])>10000||count($data['attachments'])>2000||count($data['versions'])>50000||count($data['notebooks'])>1000)fail('Backup exceeds the restore limit.');
    $bookIds=[];$noteIds=[];$metas=[];
    foreach($data['notebooks'] as $b){if(!is_array($b)||empty($b['id'])||isset($bookIds[$b['id']]))fail('Invalid notebooks.');textfield($b,'name',100);$bookIds[$b['id']]=true;}
    foreach($data['notes'] as $n){if(!is_array($n)||empty($n['id'])||isset($noteIds[$n['id']])||!isset($bookIds[$n['notebook_id']]))fail('Invalid notes.');foreach(['title'=>250,'content'=>300000,'tags'=>500,'source_url'=>4000] as $k=>$l)textfield($n,$k,$l);if(($n['source_url']??'')!==''&&!preg_match('~^https?://~i',$n['source_url']))fail('Invalid source link.');$noteIds[$n['id']]=true;}
    foreach($data['meta'] as $m){if(!isset($noteIds[$m['note_id']]))fail('Invalid metadata.');$metas[$m['note_id']]=validate_meta(['due_at'=>$m['due_at'],'checklist'=>json_decode($m['checklist'],true,512,JSON_THROW_ON_ERROR)]);}
    foreach($data['versions'] as $v){if(!isset($noteIds[$v['note_id']]))fail('Invalid history.');$s=json_decode($v['snapshot'],true,512,JSON_THROW_ON_ERROR);foreach(['title'=>250,'content'=>300000,'tags'=>500] as $k=>$l)textfield($s,$k,$l);validate_meta(['due_at'=>$s['due_at']??'','checklist'=>json_decode($s['checklist']??'[]',true,512,JSON_THROW_ON_ERROR)]);}
    $total=0;foreach($data['attachments'] as $f){if(!isset($noteIds[$f['note_id']])||!is_string($f['data']??null))fail('Invalid attachment.');$bytes=base64_decode($f['data'],true);if($bytes===false||strlen($bytes)>config()['max_upload_bytes'])fail('Attachment invalid or too large.');$total+=strlen($bytes);if($total>40*1024*1024)fail('Attachments too large in total.');textfield($f,'filename',255);textfield($f,'extracted',300000);if($f['mime']!=='message/rfc822'&&!in_array((new finfo(FILEINFO_MIME_TYPE))->buffer($bytes),['application/pdf','image/jpeg','image/png','image/webp','image/gif','text/plain','audio/webm','video/webm','audio/ogg','application/ogg','audio/mp4','video/mp4','audio/mpeg','audio/wav','audio/x-wav'],true))fail('Attachment not allowed.');}
    foreach($data['searches'] as $s){textfield($s,'name',100);textfield($s,'query',100);}
    if(count($data['links']??[])>100000)fail('Too many links.');foreach($data['links']??[] as $l)if(!isset($noteIds[$l['from_id']],$noteIds[$l['to_id']]))fail('Invalid link.');
    $created=[];db()->beginTransaction();
    try{
        $bm=[];$nm=[];foreach($data['notebooks'] as $b){sql('INSERT INTO notebooks(user_id,name) VALUES(?,?)',[$uid,mb_substr('Import · '.$b['name'],0,100)]);$bm[$b['id']]=(int)db()->lastInsertId();}
        foreach($data['notes'] as $n){$old=$n['id'];$n['notebook_id']=$bm[$n['notebook_id']];$id=create_note($uid,$n,in_array($n['source'],['manual','web','email'],true)?$n['source']:'manual');$nm[$old]=$id;sql('UPDATE notes SET favorite=?,deleted=? WHERE id=?',[!empty($n['favorite'])?1:0,!empty($n['deleted'])?1:0,$id]);if(isset($metas[$old]))put_meta($id,$metas[$old]);}
        foreach($data['attachments'] as $f){$bytes=base64_decode($f['data'],true);$key=store_file($nm[$f['note_id']],$uid,$f['filename'],$bytes,$f['mime']==='message/rfc822'?'message/rfc822':null);$created[]=$key;$aid=(int)db()->lastInsertId();if($f['extracted']!=='')sql('INSERT INTO attachment_text VALUES(?,?)',[$aid,$f['extracted']]);}
        foreach($data['versions'] as $v)sql('INSERT INTO note_versions(note_id,editor_id,snapshot,created_at) VALUES(?,?,?,?)',[$nm[$v['note_id']],$uid,$v['snapshot'],date('c')]);
        foreach(array_slice($data['searches'],0,50) as $s)sql('INSERT INTO saved_searches(user_id,name,query) VALUES(?,?,?)',[$uid,$s['name'],$s['query']]);
        $ins=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'INSERT IGNORE':'INSERT OR IGNORE';foreach($data['links']??[] as $l)sql($ins.' INTO note_links VALUES(?,?)',[$nm[$l['from_id']],$nm[$l['to_id']]]);
        db()->commit();
    }catch(Throwable $e){if(db()->inTransaction())db()->rollBack();foreach($created as $key)@unlink(config()['storage'].'/'.$key);throw $e;}
}
function scheduled_backups(): array {
    $results=[];foreach(sql('SELECT user_id,data FROM user_preferences')->fetchAll() as $r){$p=json_decode($r['data'],true);if(empty($p['auto_backup']))continue;$uid=(int)$r['user_id'];if(!account($uid)['active'])continue;$latest=backup_list($uid)[0]['file']??'';if(str_starts_with($latest,'backup-'.gmdate('Ymd')))continue;
        try{make_backup($uid);$results[]=['user_id'=>$uid,'ok'=>true];}catch(Throwable $e){$results[]=['user_id'=>$uid,'ok'=>false];log_mail($uid,'backup_error','Automatic backup failed. Try a manual backup and check storage space / size limit.');}
    }return $results;
}
