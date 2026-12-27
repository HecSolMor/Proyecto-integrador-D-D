# API de RPG Manager

URL base: `http://localhost/rpg-manager/codigo/PUBLIC/API/`

Desde una página de `codigo/PUBLIC/CLIENTE/HTML/`, la ruta relativa es `../../API/login.php`.

## Normas generales

- Todas las respuestas son JSON (`Content-Type: application/json; charset=utf-8`).
- Los datos se envían como JSON en el cuerpo, con la cabecera `Content-Type: application/json`.
- La sesión va en la cookie `PHPSESSID` (`HttpOnly`, `SameSite=Lax`). El navegador la envía sola en cada `fetch`, porque el cliente y la API están en el mismo origen.
- Los errores siempre tienen la forma `{"error": "mensaje"}`. El mensaje está en español y se puede mostrar al usuario.

| Código | Cuándo |
|---|---|
| 200 | Petición correcta |
| 401 | No hay sesión, o el email o la contraseña del login son incorrectos |
| 403 | Hay sesión, pero el modo actual (jugador o DM) no tiene permiso |
| 405 | Método HTTP no permitido (la cabecera `Allow` indica el correcto) |
| 422 | Datos no válidos o JSON mal formado |
| 500 | Error interno. El mensaje es genérico; el detalle queda en el log de Apache |

## Usuarios de prueba

Los crea `codigo/basedatos.sql`.

| Email | Contraseña | Rol |
|---|---|---|
| `dm@rpg.test` | `rpg12345` | `dm` |
| `jugador@rpg.test` | `rpg12345` | `player` |
| `jugador2@rpg.test` | `rpg12345` | `player` |
| `jugador3@rpg.test` | `rpg12345` | `player` |

## Sesión

### POST `login.php`

Comprueba el email y la contraseña e inicia la sesión.

Entrada:

```json
{ "email": "jugador@rpg.test", "password": "rpg12345" }
```

Salida `200`:

```json
{ "user": { "id": 2, "name": "Jugador de prueba", "email": "jugador@rpg.test", "role": "player" } }
```

| Código | Cuándo | Respuesta |
|---|---|---|
| 405 | El método no es POST | `{"error": "Método no permitido"}` |
| 422 | JSON mal formado | `{"error": "Los datos enviados no son un JSON válido"}` |
| 422 | Email no válido o contraseña vacía | `{"error": "Introduce un email válido y la contraseña"}` |
| 401 | El email no existe o la contraseña es incorrecta (mismo mensaje en los dos casos) | `{"error": "Email o contraseña incorrectos"}` |

### GET `me.php`

Devuelve el usuario con sesión iniciada. El cliente lo llama al cargar cada página para saber si hay sesión y qué menú mostrar según el rol.

Salida `200`: igual que la de `login.php`.

| Código | Cuándo | Respuesta |
|---|---|---|
| 401 | No hay sesión | `{"error": "Debes iniciar sesión"}` |
| 405 | El método no es GET | `{"error": "Método no permitido"}` |

### POST `logout.php`

Cierra la sesión y borra la cookie. Responde `200` aunque no hubiera sesión.

Salida `200`:

```json
{ "message": "Sesión cerrada" }
```

| Código | Cuándo | Respuesta |
|---|---|---|
| 405 | El método no es POST | `{"error": "Método no permitido"}` |

### POST `register.php`

Crea una cuenta nueva y deja la sesión iniciada (igual que tras el login).

Entrada:

```json
{ "name": "Ana", "email": "ana@rpg.test", "password": "rpg12345", "role": "player" }
```

`role` es `player` o `dm`: el modo con el que empieza, que después puede cambiar con `rol.php`. La contraseña se guarda con `password_hash` y nunca se devuelve.

Salida `201`:

```json
{ "user": { "id": 5, "name": "Ana", "email": "ana@rpg.test", "role": "player" } }
```

| Código | Cuándo | Respuesta |
|---|---|---|
| 405 | El método no es POST | `{"error": "Método no permitido"}` |
| 422 | JSON mal formado | `{"error": "Los datos enviados no son un JSON válido"}` |
| 422 | Nombre vacío o > 100, email no válido, contraseña fuera de 8–72 caracteres o rol desconocido | `{"error": "Revisa los datos del formulario", "errors": {"campo": "mensaje"}}` |
| 422 | El email ya tiene cuenta | `{"error": "Ya existe una cuenta con ese correo.", "errors": {"email": "..."}}` |

### POST `rol.php`

Cambia el modo con el que el usuario usa la aplicación. Una misma cuenta puede ser jugador en unas campañas y Dungeon Master en otras; el `role` de la sesión indica el modo en el que está ahora y es el que comprueban los permisos (`requireRole`). El modo se guarda también en `users.role`, así que el siguiente login entra con el último modo elegido. Al cambiarlo se genera un id de sesión nuevo, porque cambian los permisos.

Entrada:

```json
{ "role": "dm" }
```

Salida `200`:

```json
{ "user": { "id": 2, "name": "Jugador de prueba", "email": "jugador@rpg.test", "role": "dm" } }
```

| Código | Cuándo | Respuesta |
|---|---|---|
| 405 | El método no es POST | `{"error": "Método no permitido"}` |
| 401 | No hay sesión | `{"error": "Debes iniciar sesión"}` |
| 422 | JSON mal formado | `{"error": "Los datos enviados no son un JSON válido"}` |
| 422 | `role` no es `player` ni `dm` | `{"error": "Elige un modo válido: jugador o Dungeon Master."}` |

## Ejemplo desde el cliente

```js
const res = await fetch('../../API/login.php', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const data = await res.json();
if (!res.ok) {
  // data.error trae el mensaje para el usuario
}
```

## Pruebas con Postman

Colección: `documentacion/postman/rpg-manager.postman_collection.json`.

1. Arranca Apache y MySQL en XAMPP e importa `codigo/basedatos.sql`.
2. En Postman: Import → selecciona el archivo de la colección.
3. Run collection, en el orden en que aparecen las peticiones: cada una comprueba su código de respuesta y la siguiente depende de la cookie de la anterior.
