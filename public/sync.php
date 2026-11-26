<?php
require dirname(__DIR__).'/app/core.php';
security();session_write_close();
try{upgrade_schema();advanced_schema();$token=obs_auth();$action=$_GET['action']??'identity';if(!in_array($_SERVER['REQUEST_METHOD'],['GET','POST'],true))fail('Method not allowed.',405);if($action!=='push'&&$_SERVER['REQUEST_METHOD']!=='GET')fail('GET required.',405);obs_api($action,$token);}
catch(Throwable $e){if(db()->inTransaction())db()->rollBack();error_log('Onota sync error: '.get_class($e));fail('Sync failed. Check the server configuration.',500);}
