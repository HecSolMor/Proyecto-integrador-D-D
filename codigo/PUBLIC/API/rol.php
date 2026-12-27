<?php
// POST /codigo/PUBLIC/API/rol.php
// Cambia el modo con el que el usuario usa la aplicación: jugador o Dungeon Master.
// Entrada: {"role": "player" | "dm"}
// Salida 200: {"user": {"id", "name", "email", "role"}} con el modo nuevo.
// Se guarda también en la base de datos: el próximo login entra con el último modo elegido.
require_once __DIR__ . '/../../APP/conexion.php';
require_once __DIR__ . '/../../APP/sesiones.php';

requireMethod('POST');
$user = requireLogin();

$data = readJsonBody();
$role = $data['role'] ?? '';
if (!in_array($role, ROLES, true)) {
    jsonResponse(['error' => 'Elige un modo válido: jugador o Dungeon Master.'], 422);
}

$stmt = getDb()->prepare('UPDATE users SET role = ? WHERE id_user = ?');
$stmt->execute([$role, $user['id']]);

setSessionRole($role);
jsonResponse(['user' => currentUser()]);
