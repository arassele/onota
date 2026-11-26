<?php
declare(strict_types=1);
require_once __DIR__.'/sender_settings.php';
// Absender-Prüfung für Mails ohne Code: der Mailserver trägt in "Authentication-Results" ein, ob SPF oder DKIM bestanden
// wurde. Wir akzeptieren nur "pass" für die Domain des Absenders. Das ist so zuverlässig wie der Mailserver des Hostings.
function sender_authenticated(string $headers,string $sender): bool {
    $domain=strtolower((string)substr(strrchr($sender,'@')?:'',1));if($domain==='')return false;
    $unfolded=preg_replace('/\r?\n[ \t]+/',' ',$headers);
    if(!preg_match_all('/^Authentication-Results:(.*)$/mi',(string)$unfolded,$all))return false;
    $same=fn(string $d)=>($d=strtolower(trim($d,'<>@" ')))!==''&&($d===$domain||str_ends_with($domain,'.'.$d)||str_ends_with($d,'.'.$domain));
    foreach($all[1] as $line){
        $line=strtolower($line);
        if(preg_match('/\bdkim=pass\b[^;]*?header\.(?:d|i)=([^\s;]+)/',$line,$m)&&$same(preg_replace('/^.*@/','',$m[1])))return true;
        if(preg_match('/\bspf=pass\b[^;]*?smtp\.(?:mailfrom|helo)=([^\s;]+)/',$line,$m)&&$same(preg_replace('/^.*@/','',$m[1])))return true;
    }
    return false;
}
// Entscheidet, ob eine Mail importiert wird. Gibt "" zurück oder den Grund für das Überspringen.
function mail_skip_reason(array $u,array $prefs,string $subject,string $sender,string $headers,array $allowed,bool $personal,int $size): string {
    if(!code_matches($subject,$u['mail_key'])&&!$personal){
        if(empty($prefs['mail_nocode']))return 'Subject code missing or incorrect; no assigned personal receiving address.';
        if(!$allowed)return 'Emails without a code need a saved sender list.';
        if(!sender_is_allowed($sender,$allowed))return 'Sender not allowed. Check the sender list in the settings.';
        if(($prefs['mail_require_auth']??true)&&!sender_authenticated($headers,$sender))return 'Sender could not be verified (SPF/DKIM). You can relax this in the settings.';
    } elseif(!sender_is_allowed($sender,$allowed)||((strlen($u['mail_key'])<16||$personal)&&!$allowed))return 'Sender not allowed. Check the sender list in the settings.';
    if($size>15*1024*1024)return 'Message larger than 15 MB.';
    return '';
}

function decode_header_text(string $s): string {
    $out='';foreach(imap_mime_header_decode($s) as $p) {$charset=strtoupper($p->charset);$out.=in_array($charset,['DEFAULT','UTF-8','US-ASCII'])?$p->text:mb_convert_encoding($p->text,'UTF-8',$p->charset);}return $out;
}
function mime_params(object $p): array { $params=[];foreach(array_merge($p->parameters??[],$p->dparameters??[]) as $v)$params[strtolower($v->attribute)]=$v->value;return $params; }
function mime_parts($imap,int $uid,object $part,string $section='',int $depth=0): array {
    if($depth>15)throw new RuntimeException('MIME structure too deep.');
    if(isset($part->parts)){ $texts=[];$files=[];foreach($part->parts as $i=>$child){$r=mime_parts($imap,$uid,$child,$section===''?(string)($i+1):$section.'.'.($i+1),$depth+1);$texts=array_merge($texts,$r['texts']);$files=array_merge($files,$r['files']);}return ['texts'=>$texts,'files'=>$files];}
    $raw=$section===''?imap_body($imap,$uid,FT_UID|FT_PEEK):imap_fetchbody($imap,$uid,$section,FT_UID|FT_PEEK);
    if($raw===false)throw new RuntimeException('Email content not readable.');
    $content=match((int)($part->encoding??0)){3=>base64_decode($raw,true),4=>quoted_printable_decode($raw),default=>$raw};
    if($content===false)throw new RuntimeException('Invalid email encoding.');
    $params=mime_params($part);$name=$params['filename']??$params['name']??'';
    if(!$name&&isset($params['filename*'])){$name=rawurldecode(preg_replace("/^[^']*'[^']*'/",'', $params['filename*']));}
    if($name!=='' || strtoupper($part->disposition??'')==='ATTACHMENT')return ['texts'=>[],'files'=>[['name'=>decode_header_text($name?:'anhang.bin'),'bytes'=>$content]]];
    $sub=strtoupper($part->subtype??'');
    if((int)$part->type===0&&in_array($sub,['PLAIN','HTML'])){
        $charset=$params['charset']??'UTF-8';$content=mb_convert_encoding($content,'UTF-8',$charset);
        if($sub==='HTML'){$content=preg_replace('~<(script|style|head)\b[^>]*>.*?</\1>~is','',$content);$content=preg_replace('~<(br\s*/?|/p|/div|/li|/h[1-6])>~i',"\n",$content);$content=html_entity_decode(strip_tags($content),ENT_QUOTES|ENT_HTML5,'UTF-8');}
        return ['texts'=>[['kind'=>$sub,'text'=>trim($content)]],'files'=>[]];
    }
    return ['texts'=>[],'files'=>[]];
}
function import_mailboxes(): array {
    upgrade_schema();advanced_schema();
    if(!function_exists('imap_open'))throw new RuntimeException('The PHP IMAP module is not available. Please ask your web host to enable it for this PHP version.');
    $lock=fopen(config()['storage'].'/mail.lock','c+');if(!$lock||!flock($lock,LOCK_EX|LOCK_NB))return ['busy'=>true];
    $boxes=mailbox_all();$stats=['imported'=>0,'skipped'=>0,'errors'=>0,'mailboxes'=>count($boxes)];
    imap_timeout(IMAP_OPENTIMEOUT,10);imap_timeout(IMAP_READTIMEOUT,20);imap_timeout(IMAP_WRITETIMEOUT,10);
    foreach($boxes as $mailbox){
        $imap=null; $u=null; $stage='owner'; $boxStatus='ok';
        try {
            $u=sql('SELECT * FROM users WHERE email=?',[strtolower(trim($mailbox['owner_email']))])->fetch();if(!$u)throw new RuntimeException('No matching user.');
            if(!account((int)$u['id'])['active']){log_mail((int)$u['id'],'skipped','Account deactivated; mailbox not fetched.');continue;}
            $stage='settings'; $allowed=effective_sender_addresses((int)$u['id'],$mailbox);
            $stage='connection';
            if(!preg_match('/^[a-zA-Z0-9.-]+$/D',$mailbox['host']))throw new RuntimeException('Invalid IMAP hostname.');
            $path=mailbox_path($mailbox);
            $imap=@imap_open($path,$mailbox['username'],$mailbox['password'],OP_READONLY,1);if(!$imap)throw new RuntimeException('IMAP connection failed.');
            $stage='message';
            $status=imap_status($imap,$path,SA_UIDVALIDITY);if(!$status)throw new RuntimeException('Mailbox status not readable.');
            $uids=imap_search($imap,'ALL',SE_UID)?:[];sort($uids);$processed=0;
            foreach($uids as $uid){
                $fingerprint=hash('sha256',$mailbox['host'].'|'.$mailbox['username'].'|'.$status->uidvalidity.'|'.$uid.'|'.$u['id']);
                if(sql('SELECT fingerprint FROM mail_imports WHERE fingerprint=?',[$fingerprint])->fetch())continue;
                if(++$processed>40)break;
                $ov=imap_fetch_overview($imap,(string)$uid,FT_UID)[0]??null;
                if(!$ov)throw new RuntimeException('Email header not readable.');
                $headers=imap_fetchheader($imap,$uid,FT_UID);if($headers===false)throw new RuntimeException('Email header not readable.');
                $subject=decode_header_text($ov->subject??'No subject');$expected='[n:'.$u['mail_key'].']';
                $from=imap_rfc822_parse_adrlist($ov->from??'','');$sender=isset($from[0]->mailbox,$from[0]->host)?strtolower($from[0]->mailbox.'@'.$from[0]->host):'';
                $personal=personal_recipient($u,$headers);
                $reason=mail_skip_reason($u,pref((int)$u['id']),$subject,$sender,$headers,$allowed,$personal,(int)($ov->size??0));
                if($reason!==''){sql('INSERT INTO mail_imports VALUES(?,?,?)',[$fingerprint,'skipped',date('c')]);log_mail((int)$u['id'],'skipped',$reason);$stats['skipped']++;continue;}
                $structure=imap_fetchstructure($imap,$uid,FT_UID);if(!$structure)throw new RuntimeException('MIME structure not readable.');
                $parts=mime_parts($imap,$uid,$structure);$plain=array_filter($parts['texts'],fn($p)=>$p['kind']==='PLAIN');$chosen=$plain?:$parts['texts'];$content=implode("\n\n",array_column($chosen,'text'));$content=mb_substr($content,0,295000);
                $contentHash=mail_content_hash(trim(str_replace($expected,'',$subject)),$content,$parts['files']);
                $duplicate=sql('SELECT d.note_id FROM mail_duplicates d JOIN notes n ON n.id=d.note_id WHERE d.user_id=? AND d.content_hash=? AND n.deleted=0',[$u['id'],$contentHash])->fetchColumn();
                if($duplicate){sql('INSERT INTO mail_imports VALUES(?,?,?)',[$fingerprint,'duplicate',date('c')]);log_mail((int)$u['id'],'duplicate','Identical message already saved as note #'.$duplicate.' vorhanden.');$stats['skipped']++;continue;}
                $noteId=null;
                db()->beginTransaction();
                try {
                    $noteId=create_note((int)$u['id'],['title'=>mb_substr(trim(str_replace($expected,'',$subject)),0,250),'content'=>$content,'tags'=>'Email','notebook_id'=>route_mail_book((int)$u['id'],$sender)],'email');
                    $warnings=[];
                    $raw=imap_body($imap,$uid,FT_UID|FT_PEEK);
                    if($raw===false)throw new RuntimeException('Original message not readable.');
                    try{store_file($noteId,(int)$u['id'],'Original.eml',$headers."\r\n".$raw,'message/rfc822');}catch(RuntimeException $e){if($e instanceof PDOException)throw $e;$warnings[]='Original email could not be saved because of the file limit.';}
                    foreach($parts['files'] as $file){try{attachment($noteId,(int)$u['id'],$file['name'],$file['bytes']);}catch(RuntimeException $e){if($e instanceof PDOException)throw $e;$warnings[]=$file['name'].': '.$e->getMessage();}}
                    if($warnings)sql('UPDATE notes SET content=? WHERE id=?',[$content."\n\n--- Notes on attachments ---\n".implode("\n",$warnings),$noteId]);
                    sql('DELETE FROM mail_duplicates WHERE user_id=? AND content_hash=?',[$u['id'],$contentHash]);sql('INSERT INTO mail_duplicates VALUES(?,?,?)',[$u['id'],$contentHash,$noteId]);
                    sql('INSERT INTO mail_imports VALUES(?,?,?)',[$fingerprint,'imported',date('c')]);log_mail((int)$u['id'],'imported','Note #'.$noteId.' importiert.'.($warnings?' Notes on attachments are in the note.':''));db()->commit();$stats['imported']++;
                }catch(Throwable $e){$files=$noteId?sql('SELECT storage_key FROM attachments WHERE note_id=?',[$noteId])->fetchAll():[];if(db()->inTransaction())db()->rollBack();foreach($files as $f)@unlink(config()['storage'].'/'.$f['storage_key']);throw $e;}
            }
        }catch(Throwable $e){
            $stats['errors']++;
            $messages=[
                'owner'=>'No matching Onota user found. owner_email must match the login address.',
                'settings'=>'The sender list could not be read. Check the settings or the database.',
                'connection'=>'IMAP connection failed. Check the server name, mailbox user and password.',
                'message'=>'A message could not be read or saved. Check the mailbox and the database.'
            ];
            $stats['error_details'][]=['stage'=>$stage,'message'=>$messages[$stage]];$boxStatus=$messages[$stage];
            if($u)log_mail((int)$u['id'],'error',$messages[$stage]);
            error_log('Onota mail import: '.get_class($e).' stage='.$stage);
        }
        finally{if($imap)imap_close($imap);imap_errors();imap_alerts();if(!empty($mailbox['db_user']))mailbox_record((int)$mailbox['db_user'],$boxStatus);}
    }
    flock($lock,LOCK_UN);fclose($lock);return $stats;
}
