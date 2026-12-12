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