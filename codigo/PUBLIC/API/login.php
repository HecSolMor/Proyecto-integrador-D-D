<?php
// POST /codigo/PUBLIC/API/login.php
// Entrada: {"email": "...", "password": "..."}
// Salida 200: {"user": {"id", "name", "email", "role"}} y deja la sesión iniciada.
require_once __DIR__ . '/../../APP/conexion.php';
require_once __DIR__ . '/../../APP/sesiones.php';

requireMethod('POST');

$data = readJsonBody();
$email = is_string($data['email'] ?? null) ? trim($data['email']) : '';
$password = is_string($data['password'] ?? null) ? $data['password'] : '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
    jsonResponse(['error' => 'Introduce un email válido y la contraseña'], 422);
}

$stmt = getDb()->prepare('SELECT id_user, name, email, role, password_hash FROM users WHERE email = ?');
$stmt->execute([$email]);
$user = $stmt->fetch();

// Mismo mensaje si el email no existe o la contraseña falla: así no se revela qué emails están registrados.
if (!$user || !password_verify($password, $user['password_hash'])) {
    jsonResponse(['error' => 'Email o contraseña incorrectos'], 401);
}

loginUser($user);
jsonResponse(['user' => currentUser()]);
