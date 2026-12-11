<?php
// Respuestas JSON y errores. Lo incluyen conexion.php y sesiones.php, así que
// cualquier endpoint que use la base de datos o la sesión ya lo tiene.

// Los errores van al log de Apache (xampp/apache/logs/error.log), nunca a la respuesta.
ini_set('display_errors', '0');

// Cualquier excepción sin capturar (por ejemplo, de PDO) acaba en un 500 genérico:
// el cliente nunca ve el mensaje, el SQL, las rutas ni las credenciales.
set_exception_handler(function (Throwable $e): void {
    error_log((string) $e);
    jsonResponse(['error' => 'Error interno del servidor'], 500);
});

// Envía $data como JSON con el código HTTP indicado y termina la petición.
// Ejemplo: jsonResponse(['error' => 'Email o contraseña incorrectos'], 401);
function jsonResponse(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Corta la petición con un 405 si no llega con el método indicado.
// Ejemplo: requireMethod('POST');
function requireMethod(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header('Allow: ' . $method);
        jsonResponse(['error' => 'Método no permitido'], 405);
    }
}

// Lee el JSON que envía fetch en el cuerpo de la petición y lo devuelve como array.
// Si no es un JSON válido, responde 422 y corta la petición.
function readJsonBody(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        jsonResponse(['error' => 'Los datos enviados no son un JSON válido'], 422);
    }
    return $data;
}
