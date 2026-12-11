<?php
// GET /codigo/PUBLIC/API/me.php
// Salida 200: {"user": {"id", "name", "email", "role"}} si hay sesión; 401 si no.
// Lo usa el cliente al cargar cada página para saber quién está conectado y con qué rol.
require_once __DIR__ . '/../../APP/sesiones.php';

requireMethod('GET');

jsonResponse(['user' => requireLogin()]);
