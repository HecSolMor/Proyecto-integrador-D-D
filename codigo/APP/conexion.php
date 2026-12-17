<?php
require_once __DIR__ . '/json.php';

// Devuelve la conexión PDO a la base de datos; es la única del proyecto.
// La primera llamada conecta y las siguientes reutilizan la misma conexión.
// Ejemplo: $stmt = getDb()->prepare('SELECT * FROM users WHERE email = ?');
function getDb(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $configFile = __DIR__ . '/config.example.php';
        if (!is_file($configFile)) {
            throw new RuntimeException('Falta codigo/APP/config.php: copia config.example.php');
        }
        $config = require $configFile;

        $dsn = "mysql:host={$config['db_host']};dbname={$config['db_name']};charset=utf8mb4";
        $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }

    return $pdo;
}
