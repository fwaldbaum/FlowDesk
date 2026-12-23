<?php
// Copy to ../<public folder>_privado/config.php, next to (never inside) the public folder.
return [
    'origin' => 'https://myscrollwraped.zerosolutions.cl',
    'dsn' => 'mysql:host=localhost;dbname=CUENTA_wrapped;charset=utf8mb4',
    'db_user' => 'CUENTA_wrapped',
    'db_pass' => 'CAMBIA_ESTA_CLAVE',
    'secret' => 'php -r "echo bin2hex(random_bytes(32));"',
    'mail_from' => 'noreply@zerosolutions.cl',
    // Local testing: 'secure' => false, 'mail' => 'log', 'mail_log' => '/tmp/wrapped-mail.log', and an sqlite: dsn.
];
