<?php
require __DIR__.'/app/core.php';
$p=backup_payload(1);$before=(int)sql("SELECT COUNT(*) FROM attachments WHERE mime LIKE 'audio/%'")->fetchColumn();restore_backup(1,$p);$after=(int)sql("SELECT COUNT(*) FROM attachments WHERE mime LIKE 'audio/%'")->fetchColumn();if($after<=$before)throw new Exception('Audio backup restore failed');echo "PASS audio attachments survive backup and restore\n";
