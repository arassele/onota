<?php
declare(strict_types=1);
// Notizbücher verwalten (umbenennen, Farbe, löschen), Erinnerungen (erledigt, Kalender) und Dashboard.
const NOTEBOOK_COLORS=['','peach','teal','lilac','yellow','pink','blue','green','red','gray'];

function add_column(string $table,string $col,string $ddl): void {
    try { db()->query("SELECT $col FROM $table LIMIT 1")->closeCursor(); }
    catch(Throwable $e) { db()->exec("ALTER TABLE $table ADD COLUMN $col $ddl"); }
}
function organize_schema(): void {
    static $done=false; if($done)return; $done=true;
    add_column('notebooks','color',"VARCHAR(16) NOT NULL DEFAULT ''");
    add_column('note_meta','due_done','INTEGER NOT NULL DEFAULT 0');
}
function book_color(array $a): string {
    $c=$a['color']??'';if(!is_string($c)||!in_array($c,NOTEBOOK_COLORS,true))fail('Invalid color.');return $c;
}
function access_sql(): string { return '(n.notebook_id IN (SELECT id FROM notebooks WHERE user_id=?) OR n.notebook_id IN (SELECT book_id FROM book_members WHERE user_id=?))'; }
function iso_param(string $k): ?string {
    $v=$_GET[$k]??'';if($v==='')return null;
    if(!is_string($v)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/D',$v)||strtotime($v)===false)fail('Invalid date.');
    return gmdate('Y-m-d\TH:i:s.000\Z',strtotime($v));
}
function todo_counts(string $content): array {
    preg_match_all('/^\s*[-*+]\s+\[ \]/m',$content,$a);preg_match_all('/^\s*[-*+]\s+\[[xX]\]/m',$content,$b);
    return [count($a[0]),count($b[0])];
}
/** Notiz laden, ohne bei fehlendem Zugriff abzubrechen (für Mehrfachaktionen): null = überspringen. */
function bulk_note(int $id,int $uid,bool $write): ?array {
    $n=sql('SELECT * FROM notes WHERE id=?',[$id])->fetch();if(!$n)return null;
    $b=sql('SELECT user_id FROM notebooks WHERE id=?',[(int)$n['notebook_id']])->fetch();if(!$b)return null;
    $role=(int)$b['user_id']===$uid?'owner':sql('SELECT role FROM book_members WHERE book_id=? AND user_id=?',[(int)$n['notebook_id'],$uid])->fetchColumn();
    if(!$role||($write&&$role==='read'))return null;
    return $n+['role'=>$role];
}
function organize_api(string $action,array $u): void {
    $uid=(int)$u['id']; organize_schema();
    if($action==='notes_bulk') {
        // Mehrere Notizen auf einmal: in den Papierkorb, zurückholen, verschieben, Favorit setzen oder entfernen.
        $a=body();$op=(string)($a['op']??'');if(!in_array($op,['trash','restore','move','favorite','unfavorite'],true))fail('Unknown action.');
        $ids=array_values(array_unique(array_map('intval',(array)($a['ids']??[]))));if(!$ids||count($ids)>200)fail('Select between 1 and 200 notes.');
        $target=0;if($op==='move'){$target=(int)($a['notebook_id']??0);$tb=book_access($target,$uid,true);if((int)$tb['user_id']!==$uid)fail('Notes can only be moved into your own notebooks.',403);}
        $done=0;$skipped=0;$now=date('c');
        db()->beginTransaction();
        try{foreach($ids as $id){
            $n=bulk_note($id,$uid,true);if(!$n){$skipped++;continue;}
            if($op==='move'&&$n['role']!=='owner'){$skipped++;continue;}
            snapshot_note($n,$uid);
            $set=['trash'=>'deleted=1','restore'=>'deleted=0','move'=>'notebook_id='.$target,'favorite'=>'favorite=1','unfavorite'=>'favorite=0'][$op];
            sql('UPDATE notes SET '.$set.',version=version+1,updated_at=? WHERE id=?',[$now,$id]);$done++;
        }db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        output(['ok'=>true,'done'=>$done,'skipped'=>$skipped]);
    }
    if($action==='notes_export') {
        $a=body();$ids=array_values(array_unique(array_map('intval',(array)($a['ids']??[]))));if(!$ids||count($ids)>200)fail('Select between 1 and 200 notes.');
        $out=[];foreach($ids as $id){$n=bulk_note($id,$uid,false);if(!$n)continue;
            $bk=sql('SELECT name FROM notebooks WHERE id=?',[(int)$n['notebook_id']])->fetchColumn();
            $out[]=['id'=>(int)$n['id'],'title'=>$n['title'],'content'=>$n['content'],'tags'=>$n['tags'],'notebook'=>(string)$bk,'created_at'=>$n['created_at'],'updated_at'=>$n['updated_at']];}
        output(['notes'=>$out]);
    }
    if($action==='note_send') {
        // Eine Kopie der Notiz (Titel und Text, ohne Anhänge) an eine andere Person auf diesem Onota schicken.
        $a=body();throttle('notesend:'.$uid,30,3600);$n=own_note((int)($a['id']??0),$uid);
        $target=sql('SELECT id,name FROM users WHERE email=?',[strtolower(textfield($a,'email',190))])->fetch();
        if(!$target||(int)$target['id']===$uid||!account((int)$target['id'])['active'])fail('Please enter the login address of another existing Onota user.');
        $text=(string)$n['content'];$head='> Shared by '.preg_replace('/[\r\n]+/',' ',(string)$u['name'])."\n\n";
        $id=create_note((int)$target['id'],['title'=>$n['title'],'content'=>mb_substr($head.$text,0,299000),'tags'=>$n['tags']],'shared');
        output(['ok'=>true,'id'=>$id]);
    }
    if($action==='notebook_update') {
        $a=body();$id=(int)($a['id']??0);$b=book_access($id,$uid);if($b['role']!=='owner')fail('Only the owner can change a notebook.',403);
        $name=array_key_exists('name',$a)?textfield($a,'name',100):$b['name'];if($name==='')fail('Please enter a name.');
        $color=array_key_exists('color',$a)?book_color($a):($b['color']??'');
        sql('UPDATE notebooks SET name=?,color=? WHERE id=?',[$name,$color,$id]);output(['ok'=>true]);
    }
    if($action==='notebook_delete') {
        $a=body();$id=(int)($a['id']??0);$b=book_access($id,$uid);if($b['role']!=='owner')fail('Only the owner can delete a notebook.',403);
        $own=sql('SELECT id FROM notebooks WHERE user_id=? ORDER BY id',[$uid])->fetchAll(PDO::FETCH_COLUMN);
        if(count($own)<2)fail('You need at least one notebook.',409);
        try{if((int)sql('SELECT COUNT(*) FROM obs_tokens WHERE book_id=?',[$id])->fetchColumn())fail('Disconnect the Obsidian sync of this notebook first.',409);}catch(PDOException $e){}
        $count=(int)sql('SELECT COUNT(*) FROM notes WHERE notebook_id=?',[$id])->fetchColumn();$target=(int)($a['target']??0);
        if($count){
            if(!$target||$target===$id||!in_array((string)$target,array_map('strval',$own),true))fail('Please choose another notebook for the notes.',400);
        }
        db()->beginTransaction();
        if($count)sql('UPDATE notes SET notebook_id=? WHERE notebook_id=?',[$target,$id]);
        sql('DELETE FROM book_members WHERE book_id=?',[$id]);sql('DELETE FROM notebooks WHERE id=?',[$id]);
        db()->commit();output(['ok'=>true,'moved'=>$count]);
    }
    if($action==='reminder_done') {
        $a=body();$n=own_note((int)($a['id']??0),$uid,true);$d=empty($a['done'])?0:1;
        $m=sql('SELECT due_at FROM note_meta WHERE note_id=?',[$n['id']])->fetch();if(!$m||$m['due_at']==='')fail('This note has no reminder.',409);
        sql('UPDATE note_meta SET due_done=? WHERE note_id=?',[$d,$n['id']]);output(['ok'=>true,'done'=>$d]);
    }
    if($action==='reminders') {
        // Offene (und auf Wunsch erledigte) Erinnerungen, optional in einem Zeitraum (UTC), für Kalender und Zähler.
        $from=iso_param('from');$to=iso_param('to');$q="SELECT n.id,n.title,n.notebook_id,m.due_at,m.due_done FROM notes n JOIN note_meta m ON m.note_id=n.id WHERE n.deleted=0 AND m.due_at<>'' AND ".access_sql();$p=[$uid,$uid];
        if(($_GET['done']??'')!=='1')$q.=' AND m.due_done=0';
        if($from){$q.=' AND m.due_at>=?';$p[]=$from;}if($to){$q.=' AND m.due_at<?';$p[]=$to;}
        $q.=' ORDER BY m.due_at ASC, n.id ASC LIMIT 500';output(['reminders'=>sql($q,$p)->fetchAll()]);
    }
    if($action==='dashboard') {
        $acc=access_sql();$pp=[$uid,$uid];$now=gmdate('Y-m-d\TH:i:s.000\Z');
        $one=fn(string $q,array $p=[])=>(int)sql($q,array_merge($pp,$p))->fetchColumn();
        $counts=[
          'notes'=>$one("SELECT COUNT(*) FROM notes n WHERE n.deleted=0 AND $acc"),
          'favorites'=>$one("SELECT COUNT(*) FROM notes n WHERE n.deleted=0 AND n.favorite=1 AND $acc"),
          'reminders'=>$one("SELECT COUNT(*) FROM notes n JOIN note_meta m ON m.note_id=n.id WHERE n.deleted=0 AND m.due_at<>'' AND m.due_done=0 AND $acc"),
          'overdue'=>$one("SELECT COUNT(*) FROM notes n JOIN note_meta m ON m.note_id=n.id WHERE n.deleted=0 AND m.due_at<>'' AND m.due_done=0 AND m.due_at<? AND $acc",[$now])
        ];
        $counts['trash']=(int)sql('SELECT COUNT(*) FROM notes WHERE deleted=1 AND user_id=?',[$uid])->fetchColumn();
        $books=sql("SELECT b.id,b.name,b.color,b.user_id,CASE WHEN b.user_id=? THEN 'owner' ELSE m.role END AS role,(SELECT COUNT(*) FROM notes x WHERE x.notebook_id=b.id AND x.deleted=0) AS note_count,(SELECT MAX(x.updated_at) FROM notes x WHERE x.notebook_id=b.id AND x.deleted=0) AS last_edit FROM notebooks b LEFT JOIN book_members m ON m.book_id=b.id AND m.user_id=? WHERE b.user_id=? OR m.user_id=? ORDER BY b.id",[$uid,$uid,$uid,$uid])->fetchAll();
        $cols='n.id,n.notebook_id,n.title,SUBSTR(n.content,1,180) AS preview,n.tags,n.favorite,n.updated_at';
        $recent=sql("SELECT $cols FROM notes n WHERE n.deleted=0 AND $acc ORDER BY n.updated_at DESC, n.id DESC LIMIT 8",$pp)->fetchAll();
        $favs=sql("SELECT $cols FROM notes n WHERE n.deleted=0 AND n.favorite=1 AND $acc ORDER BY n.updated_at DESC LIMIT 6",$pp)->fetchAll();
        $due=sql("SELECT n.id,n.title,n.notebook_id,m.due_at FROM notes n JOIN note_meta m ON m.note_id=n.id WHERE n.deleted=0 AND m.due_at<>'' AND m.due_done=0 AND $acc ORDER BY m.due_at ASC LIMIT 8",$pp)->fetchAll();
        $todoRows=sql("SELECT n.id,n.notebook_id,n.title,n.content FROM notes n WHERE n.deleted=0 AND n.content LIKE '%[ ]%' AND $acc ORDER BY n.updated_at DESC LIMIT 60",$pp)->fetchAll();
        $todos=[];$open=0;foreach($todoRows as $r){[$o,$d]=todo_counts((string)$r['content']);if($o){$open+=$o;if(count($todos)<6)$todos[]=['id'=>$r['id'],'notebook_id'=>$r['notebook_id'],'title'=>$r['title'],'open'=>$o,'done'=>$d];}}
        $counts['open_todos']=$open;
        output(['counts'=>$counts,'notebooks'=>$books,'recent'=>$recent,'favorites'=>$favs,'due'=>$due,'todos'=>$todos]);
    }
}
