<?php
require dirname(__DIR__).'/app/core.php';
require_once dirname(__DIR__).'/app/google.php';
security();
// Permit the explicit form redirect to Google's account chooser; no external scripts.
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com");
try {
    $g=google_config();if(!$g)throw new RuntimeException('Google sign-in has not been set up yet.');
    throttle('google:'.($_SERVER['REMOTE_ADDR']??''),30);
    if(($_SERVER['REQUEST_METHOD']??'GET')==='POST'){
        csrf();$mode=$_POST['mode']??'login';
        if(!in_array($mode,['login','link'],true))throw new RuntimeException('Invalid action.');
        if($mode==='link'){
            $u=current_user();throttle('google-link:'.$u['id'],10);
            if(!is_string($_POST['password']??null)||!password_verify($_POST['password'],$u['password']))throw new RuntimeException('Onota password is incorrect.');
        }elseif(isset($_SESSION['uid']))throw new RuntimeException('You are already signed in.');
        $flow=['mode'=>$mode,'uid'=>$u['id']??0,'sv'=>$u['session_version']??0,'state'=>bin2hex(random_bytes(32)),'nonce'=>bin2hex(random_bytes(32)),'verifier'=>bin2hex(random_bytes(32)),'expires'=>time()+600];
        $_SESSION['google_flow']=$flow;
        // Reissue only the pending OAuth session cookie with Lax for Google's top-level GET callback.
        setcookie(session_name(),session_id(),['path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
        $query=['client_id'=>$g['client_id'],'redirect_uri'=>$g['redirect_uri'],'response_type'=>'code','scope'=>'openid email','state'=>$flow['state'],'nonce'=>$flow['nonce'],'prompt'=>'select_account','code_challenge'=>rtrim(strtr(base64_encode(hash('sha256',$flow['verifier'],true)),'+/','-_'),'='),'code_challenge_method'=>'S256'];
        header('Location: https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query($query),true,303);exit;
    }
    if(($_SERVER['REQUEST_METHOD']??'GET')!=='GET')throw new RuntimeException('Invalid request.');
    $flow=google_take_flow(is_string($_GET['state']??null)?$_GET['state']:'');
    if(isset($_GET['error']))throw new RuntimeException('Google sign-in cancelled.');
    $code=$_GET['code']??'';if(!is_string($code)||$code===''||strlen($code)>4096)throw new RuntimeException('Google response incomplete.');
    $tokens=google_json('https://oauth2.googleapis.com/token',['code'=>$code,'client_id'=>$g['client_id'],'client_secret'=>$g['client_secret'],'redirect_uri'=>$g['redirect_uri'],'grant_type'=>'authorization_code','code_verifier'=>$flow['verifier']]);
    $claims=google_verify((string)($tokens['id_token']??''),google_json('https://www.googleapis.com/oauth2/v1/certs'),$g['client_id'],$flow['nonce']);
    $u=google_finish($claims,$flow);
    session_regenerate_id(true);$_SESSION['uid']=$u['id'];$_SESSION['sv']=$u['session_version'];$_SESSION['csrf']=bin2hex(random_bytes(24));
    $_SESSION['google_notice']=$flow['mode']==='link'?'Google account linked successfully.':'Signed in with Google.';
}catch(Throwable $e){
    unset($_SESSION['google_flow']);
    $_SESSION['google_notice']=($e instanceof RuntimeException && !($e instanceof PDOException))?$e->getMessage():'Google sign-in could not be completed. Please try again.';
}
// Strip the authorization code from the address bar, and return to the normal Strict session cookie.
setcookie(session_name(),session_id(),['path'=>'/','secure'=>str_starts_with(config()['base_url'],'https://'),'httponly'=>true,'samesite'=>'Strict']);
header('Location: index.php',true,303);
