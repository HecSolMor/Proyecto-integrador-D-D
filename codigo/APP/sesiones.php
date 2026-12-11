<?php
require_once __DIR__ . '/json.php';

// httponly: el JavaScript no puede leer la cookie. samesite=Lax: el navegador no la
// envía en peticiones POST que vengan de otras webs.
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

// Inicia la sesión del usuario después de comprobar su contraseña (lo usa login.php).
// $user es una fila de la tabla users.
function loginUser(array $user): void
{
    session_regenerate_id(true); // id de sesión nuevo al entrar: evita la fijación de sesión
    $_SESSION['user'] = [
        'id'    => $user['id_user'],
        'name'  => $user['name'],
        'email' => $user['email'],
        'role'  => $user['role'],
    ];
}

// Devuelve el usuario con sesión iniciada (id, name, email, role) o null si no hay sesión.
function currentUser(): ?array
{
    return $_SESSION['user'] ?? null;
}

// Protege un endpoint: si no hay sesión, responde 401 y corta la petición.
// Si la hay, devuelve el usuario.
function requireLogin(): array
{
    $user = currentUser();
    if ($user === null) {
        jsonResponse(['error' => 'Debes iniciar sesión'], 401);
    }
    return $user;
}

// Como requireLogin(), pero además responde 403 si el usuario no tiene ese rol.
// Uso: requireRole('dm') o requireRole('player').
function requireRole(string $role): array
{
    $user = requireLogin();
    if ($user['role'] !== $role) {
        jsonResponse(['error' => 'No tienes permiso para hacer esto'], 403);
    }
    return $user;
}

// Cierra la sesión (lo usa logout.php): vacía los datos, borra la cookie del
// navegador y destruye la sesión en el servidor.
function logoutUser(): void
{
    $_SESSION = [];
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 3600,
        'path'     => $params['path'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_destroy();
}
