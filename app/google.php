<?php
declare(strict_types=1);
// Google OIDC server flow. No automatic matching or signup by email address.
function google_config(): ?array {
    $g=config()['google_login']??[];
    $base=rtrim((string)(config()['base_url']??''),'/');
    if(empty($g['enabled'])||empty($g['client_id'])||empty($g['client_secret']))return null;
    $url=parse_url($base);
    if(($url['scheme']??'')!=='https'||empty($url['host'])||isset($url['query'])||isset($url['fragment'])||isset($url['user']))return null;
    return ['client_id'=>(string)$g['client_id'],'client_secret'=>(string)$g['client_secret'],'redirect_uri'=>$base.'/google.php'];
}
function google_schema(): void {
    db()->exec('CREATE TABLE IF NOT EXISTS google_accounts (user_id INTEGER PRIMARY KEY,subject_hash VARCHAR(64) NOT NULL UNIQUE,email VARCHAR(254) NOT NULL,created_at VARCHAR(30) NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id))'.(db()->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci':''));
}
function google_json(string $url,?array $post=null): array {
    // Fixed endpoints only. TLS peer/name verification stays enabled; never follow redirects.
    if(!in_array($url,['https://oauth2.googleapis.com/token','https://www.googleapis.com/oauth2/v1/certs'],true))throw new RuntimeException('Invalid Google endpoint.');
    $opts=['http'=>['method'=>$post===null?'GET':'POST','timeout'=>15,'follow_location'=>0,'ignore_errors'=>true,'header'=>"Accept: application/json\r\n"],'ssl'=>['verify_peer'=>true,'verify_peer_name'=>true]];
    if($post!==null){$opts['http']['header'].="Content-Type: application/x-www-form-urlencoded\r\n";$opts['http']['content']=http_build_query($post);}
    $raw=@file_get_contents($url,false,stream_context_create($opts),0,262145);
    if($raw===false||strlen($raw)>262144||!preg_match('~^HTTP/\S+ 200(?: |$)~',$http_response_header[0]??''))throw new RuntimeException('Google is currently not reachable. Please try again.');
    $data=json_decode($raw,true,32,JSON_THROW_ON_ERROR);if(!is_array($data))throw new RuntimeException('Invalid Google response.');return $data;
}
function google_b64(string $s): string {
    if($s===''||!preg_match('/^[A-Za-z0-9_-]+$/D',$s))throw new RuntimeException('Invalid ID token.');
    $v=base64_decode(strtr($s,'-_','+/'),true);if($v===false)throw new RuntimeException('Invalid ID token.');return $v;
}
function google_verify(string $jwt,array $certs,string $client,string $nonce): array {
    if(strlen($jwt)>16384)throw new RuntimeException('Invalid ID token.');
    $parts=explode('.',$jwt);if(count($parts)!==3)throw new RuntimeException('Invalid ID token.');
    $h=json_decode(google_b64($parts[0]),true,16,JSON_THROW_ON_ERROR);
    $c=json_decode(google_b64($parts[1]),true,16,JSON_THROW_ON_ERROR);
    if(!is_array($h)||!is_array($c)||($h['alg']??'')!=='RS256'||!is_string($h['kid']??null)||!is_string($certs[$h['kid']]??null))throw new RuntimeException('Google signature not verified.');
    if(openssl_verify($parts[0].'.'.$parts[1],google_b64($parts[2]),$certs[$h['kid']],OPENSSL_ALGO_SHA256)!==1)throw new RuntimeException('Google signature not verified.');
    if(!in_array($c['iss']??'', ['https://accounts.google.com','accounts.google.com'],true)||($c['aud']??'')!==$client||(isset($c['azp'])&&$c['azp']!==$client))throw new RuntimeException('ID token does not belong to Onota.');
    if(!is_int($c['exp']??null)||$c['exp']<=time()||!is_int($c['iat']??null)||$c['iat']>time()+60||$c['iat']<time()-600)throw new RuntimeException('Google sign-in expired.');
    if(!is_string($c['nonce']??null)||!hash_equals($nonce,$c['nonce']))throw new RuntimeException('Google sign-in not confirmed.');
    if(!is_string($c['sub']??null)||!preg_match('/^[\x21-\x7e]{1,255}$/D',$c['sub'])||!in_array($c['email_verified']??false,[true,'true'],true)||!is_string($c['email']??null)||strlen($c['email'])>254||!filter_var($c['email'],FILTER_VALIDATE_EMAIL))throw new RuntimeException('Google account not confirmed.');
    return $c;
}
function google_take_flow(string $state): array {
    $f=$_SESSION['google_flow']??null;unset($_SESSION['google_flow']);
    if(!is_array($f)||!is_string($f['state']??null)||!hash_equals($f['state'],$state)||($f['expires']??0)<time())throw new RuntimeException('Sign-in expired. Please start again.');
    return $f;
}
function google_finish(array $claims,array $flow): array {
    google_schema();$hash=hash('sha256',$claims['sub']);
    if($flow['mode']==='link'){
        $uid=(int)$flow['uid'];
        if((int)($_SESSION['uid']??0)!==$uid||(int)($_SESSION['sv']??0)!==(int)$flow['sv'])throw new RuntimeException('Please sign in again with your password.');
        $u=sql('SELECT * FROM users WHERE id=? AND session_version=?',[$uid,$flow['sv']])->fetch();
        if(!$u||!account($uid)['active'])throw new RuntimeException('Account not available.');
        // Unique constraints prevent one Google identity linking to several Onota accounts.
        try {sql('INSERT INTO google_accounts(user_id,subject_hash,email,created_at) VALUES(?,?,?,?)',[$uid,$hash,$claims['email'],date('c')]);}
        catch(PDOException $e){if(in_array((string)$e->getCode(),['23000','23505'],true))throw new RuntimeException('This Onota or Google account is already linked.');throw $e;}
        return $u;
    }
    if(isset($_SESSION['uid']))throw new RuntimeException('You are already signed in.');
    $u=sql('SELECT u.* FROM users u JOIN google_accounts g ON g.user_id=u.id WHERE g.subject_hash=?',[$hash])->fetch();
    if(!$u)throw new RuntimeException('Google account not linked yet. First sign in with your Onota password and open Settings → Google sign-in.');
    if(!account((int)$u['id'])['active'])throw new RuntimeException('Account deactivated.');
    return $u;
}
