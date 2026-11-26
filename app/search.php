<?php
function search_constraints(array $a,string &$q,array &$p): void {
    foreach(['from'=>'>=','until'=>'<='] as $field=>$op){
        $v=$a[$field]??'';if($v==='')continue;
        if(!is_string($v)||!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$v,$m)||!checkdate((int)$m[2],(int)$m[3],(int)$m[1]))fail('Invalid search date.');
        $q.=" AND SUBSTR(updated_at,1,10) $op ?";$p[]=$v;
    }
    if(($a['from']??'')!==''&&($a['until']??'')!==''&&$a['from']>$a['until'])fail('Start date is after the end date.');
    if(($v=$a['source']??'')!==''){if(!in_array($v,['manual','email','web'],true))fail('Invalid source.');$q.=' AND source=?';$p[]=$v;}
    if(($v=$a['attachment']??'')!==''){
        $types=['any'=>null,'pdf'=>'application/pdf','image'=>'image/%','audio'=>'audio/%'];if(!array_key_exists($v,$types))fail('Invalid attachment filter.');
        $q.=' AND id IN (SELECT note_id FROM attachments'.($v==='any'?'':' WHERE mime LIKE ?'.($v==='audio'?" OR mime IN ('video/webm','video/mp4','application/ogg')":'')).')';if($v!=='any')$p[]=$types[$v];
    }
    // Erinnerungen: any, open (nicht erledigt), done, today, overdue, none. today/overdue brauchen due_from und due_to (UTC).
    if(($v=$a['reminder']??'')!==''){
        if(!in_array($v,['any','open','done','today','overdue','none'],true))fail('Invalid reminder filter.');
        $iso=function(string $k) use($a):string{$x=$a[$k]??'';if(!is_string($x)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/D',$x)||strtotime($x)===false)fail('Invalid date.');return gmdate('Y-m-d\TH:i:s.000\Z',strtotime($x));};
        $m="SELECT note_id FROM note_meta WHERE due_at<>''";
        if($v==='any')$q.=" AND notes.id IN ($m)";
        elseif($v==='open')$q.=" AND notes.id IN ($m AND due_done=0)";
        elseif($v==='done')$q.=" AND notes.id IN ($m AND due_done=1)";
        elseif($v==='none')$q.=" AND notes.id NOT IN ($m)";
        elseif($v==='today'){$q.=" AND notes.id IN ($m AND due_done=0 AND due_at>=? AND due_at<?)";$p[]=$iso('due_from');$p[]=$iso('due_to');}
        else{$q.=" AND notes.id IN ($m AND due_done=0 AND due_at<?)";$p[]=$iso('due_from');}
    }
    if(($v=$a['todo']??'')!==''){
        if(!in_array($v,['open','any'],true))fail('Invalid to-do filter.');
        $q.=$v==='open'?" AND (notes.content LIKE '%[ ]%' OR notes.id IN (SELECT note_id FROM note_meta WHERE checklist LIKE '%\"done\":false%'))":" AND (notes.content LIKE '%[ ]%' OR notes.content LIKE '%[x]%' OR notes.id IN (SELECT note_id FROM note_meta WHERE checklist<>'[]'))";
    }
    if(($tag=trim($a['tag']??''))!==''){
        if(mb_strlen($tag)>100||str_contains($tag,','))fail('Please enter a single tag.');
        // Comma-delimited tags with optional spaces, portable to SQLite and MySQL.
        $q.=" AND CONCAT(',', REPLACE(LOWER(tags),' ',''), ',') LIKE ? ESCAPE '!'";
        if(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite')$q=str_replace("CONCAT(',', REPLACE(LOWER(tags),' ',''), ',')","(',' || REPLACE(LOWER(tags),' ','') || ',')",$q);
        $p[]='%,'.str_replace(['!','%','_'],['!!','!%','!_'],str_replace(' ','',mb_strtolower($tag))).',%';
    }
}
