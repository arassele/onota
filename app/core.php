<?php
declare(strict_types=1);
function config(): array {
    static $c;
    if ($c === null) {
        $file = dirname(__DIR__).'/config.php';
        if (!is_file($file)) { http_response_code(503); exit('Onota is not set up yet. Please copy config.example.php first and read the instructions.'); }
        $c = require $file;
        if (!is_dir($c['storage'])) mkdir($c['storage'],0700,true);
    }
    return $c;
}
function db(): PDO {
    static $d;
    if (!$d) { $c=config()['db']; $d=new PDO($c['dsn'],$c['user'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]); if($d->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite') $d->exec('PRAGMA foreign_keys=ON'); }
    return $d;
}
function sql(string $q,array $p=[]): PDOStatement { $s=db()->prepare($q); $s->execute($p); return $s; }
function output(array $data,int $status=200): never { http_response_code($status); header('Content-Type: application/json; charset=utf-8'); echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function fail(string $message,int $status=400): never { output(['error'=>$message],$status); }
function security(): void {
    header('X-Content-Type-Options: nosniff'); header('Referrer-Policy: no-referrer'); header('Cache-Control: no-store');
    header("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    $c=config(); $secure=str_starts_with($c['base_url'],'https://');
    if($secure && PHP_SAPI!=='cli' && (($_SERVER['HTTPS']??'')!=='on')) { http_response_code(400); exit('Please open the HTTPS address.'); }
    if($secure) header('Strict-Transport-Security: max-age=31536000');
    ini_set('session.use_strict_mode','1'); ini_set('session.use_only_cookies','1');
    $sessions=$c['storage'].'/sessions'; if(!is_dir($sessions))mkdir($sessions,0700,true); session_save_path($sessions);
    session_name('chang_session'); session_set_cookie_params(['httponly'=>true,'secure'=>$secure,'samesite'=>'Strict','path'=>'/']); session_start();
    if(isset($_SESSION['last']) && time()-$_SESSION['last']>43200) $_SESSION=[];
    if(!isset($_SESSION['uid'])) remember_restore();
    $_SESSION['last']=time(); $_SESSION['csrf']??=bin2hex(random_bytes(24));
}
// „Angemeldet bleiben“: signiertes Cookie (Benutzer, Sitzungsversion, Ablauf). Passwortänderung,
// Passwort-Link oder Deaktivierung erhöhen die Sitzungsversion und machen es damit ungültig.
const REMEMBER_COOKIE='chang_remember';
const REMEMBER_DAYS=30;
function remember_key(): string {
    $file=config()['storage'].'/remember.key';
    if(!is_file($file)) { file_put_contents($file,bin2hex(random_bytes(32)),LOCK_EX); @chmod($file,0600); }
    return (string)file_get_contents($file);
}
function remember_cookie(string $value,int $expires): void {
    setcookie(REMEMBER_COOKIE,$value,['expires'=>$expires,'path'=>'/','secure'=>str_starts_with(config()['base_url'],'https://'),'httponly'=>true,'samesite'=>'Strict']);
}
function remember_set(array $u): void {
    $exp=time()+REMEMBER_DAYS*86400; $data=(int)$u['id'].'.'.(int)$u['session_version'].'.'.$exp;
    remember_cookie($data.'.'.hash_hmac('sha256',$data,remember_key()),$exp);
}
function remember_clear(): void { if(isset($_COOKIE[REMEMBER_COOKIE])) remember_cookie('',time()-3600); }
function remember_restore(): void {
    $v=$_COOKIE[REMEMBER_COOKIE]??''; if(!is_string($v)||!preg_match('/^(\d+)\.(\d+)\.(\d+)\.([a-f0-9]{64})$/',$v,$m)) return;
    if(!hash_equals(hash_hmac('sha256',"$m[1].$m[2].$m[3]",remember_key()),$m[4])||(int)$m[3]<time()) { remember_clear(); return; }
    try { $ok=sql('SELECT id FROM users WHERE id=? AND session_version=?',[(int)$m[1],(int)$m[2]])->fetchColumn(); } catch(Throwable) { return; }
    if(!$ok) { remember_clear(); return; }
    session_regenerate_id(true); $_SESSION['uid']=(int)$m[1]; $_SESSION['sv']=(int)$m[2];
}
function csrf(): void { if(!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??$_POST['csrf']??'')) fail('Session expired. Please reload the page.',403); }
function body(): array { $raw=file_get_contents('php://input',false,null,0,1100000); if(strlen($raw)>1000000) fail('Request too large.',413); $v=json_decode($raw,true); if(!is_array($v)) fail('Invalid request.'); return $v; }
function textfield(array $a,string $k,int $limit,string $default=''): string { $v=$a[$k]??$default; if(!is_string($v)||mb_strlen($v)>$limit) fail('Invalid field: '.$k); return trim($v); }
function throttle(string $scope,int $max=30,int $window=900): void {
    $path=config()['storage'].'/rate-'.hash('sha256',$scope).'.json'; $f=fopen($path,'c+'); if(!$f||!flock($f,LOCK_EX)) fail('Service temporarily unavailable.',503);
    $r=json_decode(stream_get_contents($f),true)?:['start'=>time(),'count'=>0];
    if(time()-$r['start']>$window) $r=['start'=>time(),'count'=>0];
    $r['count']++; ftruncate($f,0); rewind($f); fwrite($f,json_encode($r)); flock($f,LOCK_UN); fclose($f);
    if($r['count']>$max) {header('Retry-After: '.$window); fail('Too many attempts. Please try again later.',429);}
}
function current_user(bool $clipAllowed=false): array {
    $token=$_SERVER['HTTP_X_CHANG_TOKEN']??'';
    if($token!=='') {
        if(!$clipAllowed) fail('This key may only save new clips.',403);
        throttle('clip:'.($_SERVER['REMOTE_ADDR']??''),120,300);
        $u=sql('SELECT * FROM users WHERE clip_hash=?',[hash('sha256',$token)])->fetch();
    } else { $u=isset($_SESSION['uid'])?sql('SELECT * FROM users WHERE id=? AND session_version=?',[$_SESSION['uid'],$_SESSION['sv']??0])->fetch():false; }
    if(!$u) fail('Please sign in.',401);if(!account((int)$u['id'])['active'])fail('Account deactivated.',403);return $u;
}
function own_note(int $id,int $uid,bool $write=false): array {
    $n=sql('SELECT * FROM notes WHERE id=?',[$id])->fetch();if(!$n)fail('Note not found.',404);
    $b=book_access((int)$n['notebook_id'],$uid,$write);return $n+['role'=>$b['role']];
}
function notebook(int $id,int $uid): void {book_access($id,$uid,true);}
function create_note(int $uid,array $a,string $source='manual'): int {
    $book=(int)($a['notebook_id']??0); if(!$book) $book=(int)sql('SELECT id FROM notebooks WHERE user_id=? ORDER BY id LIMIT 1',[$uid])->fetchColumn(); notebook($book,$uid); $owner=(int)book_access($book,$uid,true)['user_id'];
    $url=textfield($a,'source_url',4000); if($url!=='' && !preg_match('~^https?://~i',$url)) fail('Invalid web address.');
    sql('INSERT INTO notes(user_id,notebook_id,title,content,tags,source,source_url,favorite,deleted,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,0,1,?,?)',[$owner,$book,textfield($a,'title',250,'New note')?:'New note',textfield($a,'content',300000),textfield($a,'tags',500),$source,$url,date('c'),date('c')]); return (int)db()->lastInsertId();
}
function schema(): void {
    $id=db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='sqlite'?'INTEGER PRIMARY KEY AUTOINCREMENT':'INTEGER PRIMARY KEY AUTO_INCREMENT';
    $tables=[
    "users (id $id, name VARCHAR(100) NOT NULL,email VARCHAR(190) NOT NULL UNIQUE,password VARCHAR(255) NOT NULL,clip_hash VARCHAR(64) NULL,mail_key VARCHAR(64) NOT NULL,session_version INTEGER NOT NULL DEFAULT 1)",
    "notebooks (id $id,user_id INTEGER NOT NULL,name VARCHAR(100) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id))",
    "notes (id $id,user_id INTEGER NOT NULL,notebook_id INTEGER NOT NULL,title VARCHAR(250) NOT NULL,content MEDIUMTEXT NOT NULL,tags VARCHAR(500) NOT NULL,source VARCHAR(20) NOT NULL,source_url TEXT NOT NULL,favorite INTEGER NOT NULL DEFAULT 0,deleted INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,created_at VARCHAR(30) NOT NULL,updated_at VARCHAR(30) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(notebook_id) REFERENCES notebooks(id))",
    "attachments (id $id,note_id INTEGER NOT NULL,user_id INTEGER NOT NULL,filename VARCHAR(255) NOT NULL,storage_key VARCHAR(64) NOT NULL,mime VARCHAR(100) NOT NULL,size INTEGER NOT NULL,FOREIGN KEY(note_id) REFERENCES notes(id))",
    "mail_imports (fingerprint VARCHAR(64) PRIMARY KEY,status VARCHAR(20) NOT NULL,created_at VARCHAR(30) NOT NULL)"
    ];
    foreach($tables as $t) db()->exec('CREATE TABLE IF NOT EXISTS '.$t.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
}
function add_user(string $name,string $email,string $password): void {
    sql('INSERT INTO users(name,email,password,mail_key) VALUES(?,?,?,?)',[$name,strtolower($email),password_hash($password,PASSWORD_DEFAULT),bin2hex(random_bytes(16))]); $uid=(int)db()->lastInsertId();
    foreach(['Inbox','General'] as $n) sql('INSERT INTO notebooks(user_id,name) VALUES(?,?)',[$uid,$n]);
}
function attachment(int $note,int $uid,string $name,string $bytes): void { store_file($note,$uid,$name,$bytes); }
function store_file(int $note,int $uid,string $name,string $bytes,?string $trustedMime=null): string {
    if(strlen($bytes)>config()['max_upload_bytes']) throw new RuntimeException('Attachment too large (maximum 10 MB).');
    $mime=$trustedMime??(new finfo(FILEINFO_MIME_TYPE))->buffer($bytes); $allowed=['application/pdf','image/jpeg','image/png','image/webp','image/gif','text/plain','audio/webm','video/webm','audio/ogg','application/ogg','audio/mp4','video/mp4','audio/mpeg','audio/wav','audio/x-wav'];
    if($trustedMime!=='message/rfc822'&&!in_array($mime,$allowed,true)) throw new RuntimeException('Attachment skipped: only PDF, images, text and supported audio/media files are allowed.');
    $key=bin2hex(random_bytes(24)); $path=config()['storage'].'/'.$key;
    if(file_put_contents($path,$bytes,LOCK_EX)===false) throw new RuntimeException('Attachment could not be saved.'); chmod($path,0600);
    try {sql('INSERT INTO attachments(note_id,user_id,filename,storage_key,mime,size) VALUES(?,?,?,?,?,?)',[$note,$uid,mb_substr(basename(str_replace('\\','/',$name)),0,240),$key,$mime,strlen($bytes)]);} catch(Throwable $e) {unlink($path);throw $e;}
    return $key;
}

require_once __DIR__.'/features.php';

require_once __DIR__.'/advanced.php';

require_once __DIR__.'/obsidian.php';
require_once __DIR__.'/organize.php';
require_once __DIR__.'/linkpreview.php';
require_once __DIR__.'/mailbox.php';
