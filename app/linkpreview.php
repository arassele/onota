<?php
declare(strict_types=1);
// Link-Vorschau (Titel, Beschreibung, Seitenname, Bild) für Link-Karten im Editor.
// Schutz vor Zugriffen auf interne Adressen: nur http/https auf Port 80/443, Auflösung und Prüfung der IP
// (private/reservierte Bereiche gesperrt, bei cURL wird die geprüfte IP fest verwendet), höchstens 3 Weiterleitungen,
// kleine Größenlimits, kurze Zeitgrenzen. Ergebnisse werden zwischengespeichert.
function lp_schema(): void {
    static $done=false; if($done)return; $done=true;
    db()->exec('CREATE TABLE IF NOT EXISTS link_previews (url_hash VARCHAR(40) PRIMARY KEY,url TEXT NOT NULL,title VARCHAR(300) NOT NULL,description VARCHAR(600) NOT NULL,site VARCHAR(160) NOT NULL,image_key VARCHAR(64) NOT NULL,image_mime VARCHAR(30) NOT NULL,fetched_at INTEGER NOT NULL)'.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
}
function lp_dir(): string { $d=config()['storage'].'/linkcache'; if(!is_dir($d))mkdir($d,0700,true); return $d; }
function lp_ip_ok(string $ip): bool {
    if(!empty(config()['link_preview_allow_private']))return true;   // nur für Tests auf dem eigenen Rechner
    return filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE)!==false;
}
function lp_resolve(string $host): ?string {
    if(filter_var($host,FILTER_VALIDATE_IP))return lp_ip_ok($host)?$host:null;
    if(!preg_match('/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i',$host))return null;
    $ips=@gethostbynamel($host)?:[];if(!$ips)return null;
    foreach($ips as $ip)if(!lp_ip_ok($ip))return null;
    return $ips[0];
}
function lp_abs(string $base,string $ref): ?string {
    if(preg_match('~^https?://~i',$ref))return $ref;
    $b=parse_url($base);if(!$b||empty($b['host']))return null;$origin=$b['scheme'].'://'.$b['host'].(isset($b['port'])?':'.$b['port']:'');
    if(str_starts_with($ref,'//'))return $b['scheme'].':'.$ref;
    if(str_starts_with($ref,'/'))return $origin.$ref;
    $dir=preg_replace('~[^/]*$~','',$b['path']??'/');return $origin.$dir.$ref;
}
// Holt eine URL sicher. Gibt ['body','type','url'] oder null zurück.
function lp_fetch(string $url,int $max): ?array {
    for($hop=0;$hop<4;$hop++){
        $p=parse_url($url);
        if(!$p||!in_array($p['scheme']??'',['http','https'],true)||empty($p['host'])||isset($p['user'])||isset($p['pass']))return null;
        $port=(int)($p['port']??($p['scheme']==='https'?443:80));if(!in_array($port,[80,443],true)&&empty(config()['link_preview_allow_private']))return null;
        $ip=lp_resolve($p['host']);if(!$ip)return null;
        $buf='';$loc='';$type='';
        if(function_exists('curl_init')){
            $ch=curl_init($url);
            curl_setopt_array($ch,[CURLOPT_RESOLVE=>[$p['host'].':'.$port.':'.$ip],CURLOPT_FOLLOWLOCATION=>false,CURLOPT_TIMEOUT=>6,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_RETURNTRANSFER=>true,
                CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,CURLOPT_USERAGENT=>'Mozilla/5.0 (compatible; OnotaLinkPreview/1.0)',CURLOPT_ENCODING=>'',
                CURLOPT_HTTPHEADER=>['Accept: text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5'],
                CURLOPT_WRITEFUNCTION=>function($c,$d)use(&$buf,$max){$buf.=$d;return strlen($buf)>$max?0:strlen($d);},
                CURLOPT_HEADERFUNCTION=>function($c,$h)use(&$loc,&$type){if(stripos($h,'location:')===0)$loc=trim(substr($h,9));if(stripos($h,'content-type:')===0)$type=strtolower(trim(substr($h,13)));return strlen($h);}]);
            curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
        } else {
            // Ohne cURL: Verbindung direkt zur geprüften IP, Name nur im Host-Header bzw. für das Zertifikat.
            $target=$p['scheme'].'://'.(str_contains($ip,':')?'['.$ip.']':$ip).':'.$port.($p['path']??'/').(isset($p['query'])?'?'.$p['query']:'');
            $ctx=stream_context_create(['http'=>['method'=>'GET','timeout'=>6,'follow_location'=>0,'ignore_errors'=>true,'header'=>"Host: {$p['host']}\r\nUser-Agent: Mozilla/5.0 (compatible; OnotaLinkPreview/1.0)\r\nAccept: text/html,image/*\r\n"],'ssl'=>['peer_name'=>$p['host'],'SNI_server_name'=>$p['host']]]);
            $h=@fopen($target,'r',false,$ctx);if(!$h)return null;$buf=(string)stream_get_contents($h,$max+1);$meta=stream_get_meta_data($h);fclose($h);
            $code=0;foreach($meta['wrapper_data']??[] as $line){if(preg_match('~^HTTP/\S+\s+(\d{3})~',$line,$m))$code=(int)$m[1];if(stripos($line,'location:')===0)$loc=trim(substr($line,9));if(stripos($line,'content-type:')===0)$type=strtolower(trim(substr($line,13)));}
        }
        if($code>=300&&$code<400&&$loc!==''){$n=lp_abs($url,$loc);if(!$n)return null;$url=$n;continue;}
        if($code<200||$code>=300||strlen($buf)>$max)return null;
        return ['body'=>$buf,'type'=>$type,'url'=>$url];
    }
    return null;
}
function lp_text(string $s,int $n): string { $s=html_entity_decode(strip_tags($s),ENT_QUOTES|ENT_HTML5,'UTF-8');$s=trim(preg_replace('/\s+/u',' ',$s)??'');return mb_substr($s,0,$n); }
function lp_parse(string $html,string $type,string $url): array {
    $cs='utf-8';if(preg_match('/charset=([\w-]+)/i',$type,$m))$cs=strtolower($m[1]);elseif(preg_match('/<meta[^>]+charset=["\']?([\w-]+)/i',substr($html,0,4096),$m))$cs=strtolower($m[1]);
    if($cs!=='utf-8'&&$cs!=='utf8'&&function_exists('mb_convert_encoding')){$conv=@mb_convert_encoding($html,'UTF-8',$cs);if(is_string($conv))$html=$conv;}
    $out=['title'=>'','description'=>'','site'=>'','image'=>''];
    libxml_use_internal_errors(true);$d=new DOMDocument();$d->loadHTML('<?xml encoding="utf-8" ?>'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING);libxml_clear_errors();
    $meta=[];foreach($d->getElementsByTagName('meta') as $m){$k=strtolower($m->getAttribute('property')?:$m->getAttribute('name'));if($k!==''&&!isset($meta[$k]))$meta[$k]=$m->getAttribute('content');}
    $title=$meta['og:title']??$meta['twitter:title']??'';if($title===''){$t=$d->getElementsByTagName('title')->item(0);$title=$t?$t->textContent:'';}
    $out['title']=lp_text($title,300);$out['description']=lp_text($meta['og:description']??$meta['twitter:description']??$meta['description']??'',600);
    $host=(string)parse_url($url,PHP_URL_HOST);$out['site']=lp_text($meta['og:site_name']??preg_replace('/^www\./i','',$host),160);
    $img=$meta['og:image']??$meta['twitter:image']??'';if($img!=='')$out['image']=lp_abs($url,trim($img))??'';
    return $out;
}
function lp_store_image(string $url): array {
    $r=lp_fetch($url,1500000);if(!$r)return ['',''];
    $mime=(new finfo(FILEINFO_MIME_TYPE))->buffer($r['body']);if(!in_array($mime,['image/jpeg','image/png','image/webp','image/gif'],true))return ['',''];
    $key=bin2hex(random_bytes(20));if(file_put_contents(lp_dir().'/'.$key,$r['body'],LOCK_EX)===false)return ['',''];chmod(lp_dir().'/'.$key,0600);return [$key,$mime];
}
function lp_api(string $action,array $u): void {
    $uid=(int)$u['id'];
    if($action==='link_preview'){
        lp_schema();throttle('lp:'.$uid,60,300);
        $url=trim((string)($_GET['url']??''));if($url===''||strlen($url)>2000||!preg_match('~^https?://~i',$url)||preg_match('/\s/',$url))fail('Invalid web address.');
        $hash=sha1($url);$row=sql('SELECT * FROM link_previews WHERE url_hash=?',[$hash])->fetch();
        $ttl=$row&&$row['title']===''?3600:604800;
        if(!$row||(int)$row['fetched_at']<time()-$ttl){
            $info=['title'=>'','description'=>'','site'=>(string)parse_url($url,PHP_URL_HOST),'image'=>''];$key='';$imime='';
            $r=lp_fetch($url,400000);
            if($r&&(str_contains($r['type'],'html')||$r['type']==='')){$info=lp_parse($r['body'],$r['type'],$r['url']);if($info['image']!=='')[$key,$imime]=lp_store_image($info['image']);}
            if($row&&$row['image_key']!==''&&$row['image_key']!==$key)@unlink(lp_dir().'/'.$row['image_key']);
            sql('DELETE FROM link_previews WHERE url_hash=?',[$hash]);
            sql('INSERT INTO link_previews(url_hash,url,title,description,site,image_key,image_mime,fetched_at) VALUES(?,?,?,?,?,?,?,?)',[$hash,$url,$info['title'],$info['description'],mb_substr($info['site'],0,160),$key,$imime,time()]);
            $row=sql('SELECT * FROM link_previews WHERE url_hash=?',[$hash])->fetch();
        }
        output(['url'=>$url,'title'=>$row['title'],'description'=>$row['description'],'site'=>$row['site'],'image'=>$row['image_key']!==''?'api.php?action=link_image&k='.$row['image_key']:'']);
    }
    if($action==='link_image'){
        lp_schema();$k=(string)($_GET['k']??'');if(!preg_match('/^[a-f0-9]{40}$/D',$k))fail('Not found.',404);
        $row=sql('SELECT image_mime FROM link_previews WHERE image_key=?',[$k])->fetch();$path=lp_dir().'/'.$k;if(!$row||!is_file($path))fail('Not found.',404);
        header('Content-Type: '.$row['image_mime']);header("Content-Security-Policy: default-src 'none'; sandbox");header('Cache-Control: private, max-age=604800');header('Content-Length: '.filesize($path));readfile($path);exit;
    }
}
