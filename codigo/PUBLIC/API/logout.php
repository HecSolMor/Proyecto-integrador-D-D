<?php
// POST /codigo/PUBLIC/API/logout.php
// Salida 200: {"message": "Sesión cerrada"}. Responde 200 aunque no hubiera sesión.
// Es POST y no GET para que otra web no pueda cerrar la sesión con un simple enlace.
require_once __DIR__ . '/../../APP/sesiones.php';

requireMethod('POST');

logoutUser();
jsonResponse(['message' => 'Sesión cerrada']);
