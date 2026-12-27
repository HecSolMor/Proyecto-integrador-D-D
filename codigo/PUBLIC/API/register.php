<?php
// POST /codigo/PUBLIC/API/register.php
// Entrada: {"name": "...", "email": "...", "password": "...", "role": "player" | "dm"}
// role es el modo con el que empieza; después lo puede cambiar con rol.php.
// Salida 201: {"user": {"id", "name", "email", "role"}} y deja la sesión iniciada.
// Salida 422: {"error": "...", "errors": {"campo": "mensaje"}} con los campos incorrectos.
require_once __DIR__ . '/../../APP/conexion.php';
require_once __DIR__ . '/../../APP/sesiones.php';

requireMethod('POST');

$data = readJsonBody();
$name = is_string($data['name'] ?? null) ? trim($data['name']) : '';
$email = is_string($data['email'] ?? null) ? trim($data['email']) : '';
$password = is_string($data['password'] ?? null) ? $data['password'] : '';
$role = $data['role'] ?? '';

// Las mismas reglas que el formulario (el cliente se puede saltar, el servidor no)
$errors = [];
if ($name === '' || mb_strlen($name) > 100) {
    $errors['name'] = 'El nombre es obligatorio (máximo 100 caracteres).';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    $errors['email'] = 'Introduce un correo electrónico válido.';
}
// password_hash (bcrypt) solo usa los primeros 72 bytes
if (mb_strlen($password) < 8 || strlen($password) > 72) {
    $errors['password'] = 'La contraseña debe tener entre 8 y 72 caracteres.';
}
if (!in_array($role, ROLES, true)) {
    $errors['role'] = 'Elige cómo quieres empezar: como jugador o como Dungeon Master.';
}
if ($errors) {
    jsonResponse(['error' => 'Revisa los datos del formulario', 'errors' => $errors], 422);
}

$db = getDb();
try {
    $stmt = $db->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
} catch (PDOException $e) {
    // 23000: el email ya existe (UNIQUE). Cualquier otro error acaba en el 500 genérico.
    if ($e->getCode() === '23000') {
        $message = 'Ya existe una cuenta con ese correo.';
        jsonResponse(['error' => $message, 'errors' => ['email' => $message]], 422);
    }
    throw $e;
}

loginUser([
    'id_user' => (int) $db->lastInsertId(),
    'name'    => $name,
    'email'   => $email,
    'role'    => $role,
]);
jsonResponse(['user' => currentUser()], 201);
