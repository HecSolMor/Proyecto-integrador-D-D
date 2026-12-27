// Rutas relativas desde codigo/PUBLIC/CLIENTE/HTML/index.html
var API_BASE = "../../API";
var MOCK_BASE = "../../../MOCK";

// Envía email y contraseña por POST en JSON a login.php
// Devuelve la promesa de fetch() con la respuesta ya convertida a JSON
function loginUsuario(email, password) {
    var datos = {
        email: email,
        password: password
    };

    return fetch(API_BASE + "/login.php", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(datos)
    })
    .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
            if (!respuesta.ok) {
                return Promise.reject(cuerpo);
            }
            return cuerpo;
        });
    });
}

// Cierra la sesión actual enviando POST a logout.php
function logoutUsuario() {
    return fetch(API_BASE + "/logout.php", {
        method: "POST"
    })
    .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
            if (!respuesta.ok) {
                return Promise.reject(cuerpo);
            }
            return cuerpo;
        });
    });
}

// Consulta el usuario con sesión activa mediante GET a me.php
function obtenerUsuarioActual() {
    return fetch(API_BASE + "/me.php", {
        method: "GET"
    })
    .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
            if (!respuesta.ok) {
                return Promise.reject(cuerpo);
            }
            return cuerpo;
        });
    });
}

// Crea la cuenta enviando nombre, email, contraseña y rol por POST en JSON a register.php.
// Si todo va bien, el servidor ya deja la sesión iniciada.
function registrarUsuario(datos) {
    return fetch(API_BASE + "/register.php", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(datos)
    })
    .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
            if (!respuesta.ok) {
                return Promise.reject(cuerpo);
            }
            return cuerpo;
        });
    });
}
// Cambia el modo de la sesión ("player" o "dm") enviando POST en JSON a rol.php.
// El servidor lo recuerda: el próximo login entra con el último modo elegido.
function cambiarRol(role) {
    return fetch(API_BASE + "/rol.php", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ role: role })
    })
    .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
            if (!respuesta.ok) {
                return Promise.reject(cuerpo);
            }
            return cuerpo;
        });
    });
}

function leerMock(nombre) {
    var guardado = sessionStorage.getItem("mock:" + nombre);
    if (guardado) {
        return Promise.resolve(JSON.parse(guardado));
    }

    return fetch(MOCK_BASE + "/" + nombre + ".json").then(function (respuesta) {
        if (!respuesta.ok) {
            return Promise.reject(new Error("No se pudo cargar " + nombre + ".json"));
        }
        return respuesta.json();
    });
}

function guardarMock(nombre, datos) {
    sessionStorage.setItem("mock:" + nombre, JSON.stringify(datos));
}

// Lee varios mocks a la vez: leerMocks(["characters", "campaigns"]).then(function (d) { d.characters... })
function leerMocks(nombres) {
    return Promise.all(nombres.map(leerMock)).then(function (lista) {
        var datos = {};
        nombres.forEach(function (nombre, i) {
            datos[nombre] = lista[i];
        });
        return datos;
    });
}

// Lee el archivo MOCK/campaigns.json y lo convierte de texto JSON a objeto/array con JSON.parse()
function obtenerCampanasMock() {
    return fetch(MOCK_BASE + "/campaigns.json")
        .then(function (respuesta) {
            return respuesta.text();
        })
        .then(function (textoJson) {
            return JSON.parse(textoJson);
        });
}

// Lee el archivo MOCK/invitations.json y lo convierte de texto JSON a objeto/array con JSON.parse()
function obtenerInvitacionesMock() {
    return fetch(MOCK_BASE + "/invitations.json")
        .then(function (respuesta) {
            return respuesta.text();
        })
        .then(function (textoJson) {
            return JSON.parse(textoJson);
        });
}