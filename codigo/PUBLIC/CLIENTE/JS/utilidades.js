// utilidades.js - Funciones de pantalla que comparten varias páginas
// (ficha, formulario de personaje, campañas, partidas y modo partida)

var IMAGEN_PERSONAJE = "../IMG/personaje.svg";

var NOMBRE_ESTADO_CAMPANA = {
    recruiting: "Buscando jugadores",
    active: "Activa",
    finished: "Terminada"
};

var NOMBRE_MODALIDAD = {
    online: "Online",
    in_person: "Presencial",
    hybrid: "Híbrida"
};

// Crea un elemento con clase y texto. El texto va con textContent,
// así lo que escribe el usuario nunca se interpreta como HTML.
function crearEl(etiqueta, clase, texto) {
    var el = document.createElement(etiqueta);
    if (clase) {
        el.className = clase;
    }
    if (texto !== undefined && texto !== null) {
        el.textContent = texto;
    }
    return el;
}

// Número que llega en la URL: info-partida.html?id=3 -> 3. Si no es válido, null.
function idDeLaUrl(nombre) {
    var numero = Number(new URLSearchParams(window.location.search).get(nombre || "id"));
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

// Modificador de una característica de D&D: (valor - 10) / 2 redondeado hacia abajo
function textoModificador(valor) {
    var mod = Math.floor((Number(valor) - 10) / 2);
    return (mod >= 0 ? "+" : "") + mod;
}

// "2026-12-18 18:00:00" -> { fecha: "vie, 18 dic 2026", hora: "18:00" }
function formatearFecha(texto) {
    var fecha = new Date(texto.replace(" ", "T"));
    return {
        fecha: fecha.toLocaleDateString("es-ES", {
            weekday: "short", day: "numeric", month: "short", year: "numeric"
        }),
        hora: texto.slice(11, 16)
    };
}

// Personaje del usuario que juega en la campaña (un personaje solo puede
// estar en una campaña activa; los deshabilitados no cuentan)
function miPersonajeEn(personajes, userId, campaignId) {
    return personajes.find(function (pj) {
        return pj.user_id === userId && !pj.disabled &&
            pj.campaign && pj.campaign.id === campaignId;
    }) || null;
}

// <img> del personaje con imagen de respaldo si no tiene o no carga
function imagenPersonaje(personaje, clase) {
    var img = crearEl("img", clase);
    img.src = personaje.image || IMAGEN_PERSONAJE;
    img.alt = "Retrato de " + personaje.name;
    img.addEventListener("error", function () {
        img.src = IMAGEN_PERSONAJE;
    }, { once: true });
    return img;
}

// Muestra un mensaje en lugar del contenido cuando falta el dato (id incorrecto, etc.)
function mostrarNoEncontrado(contenedor, texto, enlace, textoEnlace) {
    contenedor.innerHTML = "";
    var caja = crearEl("div", "aviso-vacio");
    caja.appendChild(crearEl("p", "", texto));
    var a = crearEl("a", "enlace-flecha", textoEnlace);
    a.href = enlace;
    caja.appendChild(a);
    contenedor.appendChild(caja);
}
