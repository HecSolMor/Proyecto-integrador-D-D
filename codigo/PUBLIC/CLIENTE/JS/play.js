
"use strict";

// ========================================
// VARIABLES GLOBALES
// ========================================

let personajes = [];
let personajeActual = null;
let modificadores = [];

// ========================================
// ELEMENTOS HTML
// ========================================

const selectorPersonaje = document.getElementById("personaje");
const estadoGuardado = document.getElementById("estado-guardado");

const vidaActual = document.getElementById("vida-actual");
const vidaMaxima = document.getElementById("vida-maxima");
const barraVida = document.getElementById("barra-vida");

const resistenciaActual = document.getElementById("resistencia-actual");
const barraResistencia = document.getElementById("barra-resistencia");

const listaModificadores = document.getElementById("lista-modificadores");
const formularioModificador = document.getElementById("form-modificador");

const notasPartida = document.getElementById("notas-partida");

// ========================================
// CARGAR PERSONAJES
// ========================================

async function cargarPersonajes() {
    try {
        const respuesta = await fetch("../../../MOCK/characters.json");

        if (!respuesta.ok) {
            throw new Error("No se pudieron cargar los personajes.");
        }

        personajes = await respuesta.json();

        // En los datos MOCK, el usuario de prueba tiene id 2.
        const personajesUsuario = personajes.filter(
            personaje => personaje.user_id === 2
        );

        personajesUsuario.forEach(personaje => {
            const opcion = document.createElement("option");

            opcion.value = personaje.id_character;
            opcion.textContent = personaje.name;

            selectorPersonaje.appendChild(opcion);
        });

    } catch (error) {
        console.error("Error al cargar personajes:", error);
        estadoGuardado.textContent =
            "No se pudieron cargar los personajes.";
    }
}

// ========================================
// SELECCIONAR PERSONAJE
// ========================================

selectorPersonaje.addEventListener("change", function () {
    const idSeleccionado = Number(this.value);

    personajeActual = personajes.find(
        personaje => personaje.id_character === idSeleccionado
    );

    if (!personajeActual) {
        limpiarInterfaz();
        return;
    }

    // Copia de los modificadores para trabajar con ellos.
    modificadores = (personajeActual.modifiers || []).map(modificador => ({
        ...modificador
    }));

    notasPartida.value = "";

    actualizarInterfaz();
    estadoGuardado.textContent = "";
});

// ========================================
// LIMPIAR INTERFAZ
// ========================================

function limpiarInterfaz() {
    personajeActual = null;
    modificadores = [];

    vidaActual.textContent = "—";
    vidaMaxima.textContent = "—";
    barraVida.value = 0;
    barraVida.max = 1;

    resistenciaActual.textContent = "—";

    // La base de datos no define resistencia máxima.
    barraResistencia.hidden = true;

    listaModificadores.innerHTML = "";
    notasPartida.value = "";

    document.getElementById("fuerza-base").textContent = "—";
    document.getElementById("destreza-base").textContent = "—";
    document.getElementById("constitucion-base").textContent = "—";
    document.getElementById("inteligencia-base").textContent = "—";
    document.getElementById("sabiduria-base").textContent = "—";
    document.getElementById("carisma-base").textContent = "—";

    document.getElementById("fuerza-mod").textContent = "—";
    document.getElementById("destreza-mod").textContent = "—";
    document.getElementById("constitucion-mod").textContent = "—";
    document.getElementById("inteligencia-mod").textContent = "—";
    document.getElementById("sabiduria-mod").textContent = "—";
    document.getElementById("carisma-mod").textContent = "—";
}

// ========================================
// ACTUALIZAR INTERFAZ
// ========================================

function actualizarInterfaz() {
    if (!personajeActual) return;

    // Puntos de vida
    vidaActual.textContent = personajeActual.hp_current;
    vidaMaxima.textContent = personajeActual.hp_max;

    barraVida.max = personajeActual.hp_max;
    barraVida.value = personajeActual.hp_current;

    // Resistencia: no tiene máximo definido en la BD.
    resistenciaActual.textContent = personajeActual.resistance;
    barraResistencia.hidden = true;

    // Características base: solo lectura.
    mostrarCaracteristicas();

    // Modificadores
    mostrarModificadores();
}

// ========================================
// MOSTRAR CARACTERÍSTICAS BASE
// ========================================

function mostrarCaracteristicas() {
    const caracteristicas = [
        "strength",
        "dexterity",
        "constitution",
        "intelligence",
        "wisdom",
        "charisma"
    ];

    const nombres = [
        "fuerza",
        "destreza",
        "constitucion",
        "inteligencia",
        "sabiduria",
        "carisma"
    ];

    caracteristicas.forEach((caracteristica, indice) => {
        const valor = personajeActual[caracteristica];
        const modificador = Math.floor((valor - 10) / 2);

        document.getElementById(
            `${nombres[indice]}-base`
        ).textContent = valor;

        document.getElementById(
            `${nombres[indice]}-mod`
        ).textContent = modificador >= 0
            ? `+${modificador}`
            : modificador;
    });
}

// ========================================
// VALIDAR CANTIDAD
// ========================================

function obtenerCantidad(idInput) {
    const campo = document.getElementById(idInput);
    const cantidad = Number(campo.value);

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
        alert("Introduce una cantidad entera mayor que 0.");
        campo.focus();
        return null;
    }

    return cantidad;
}

// ========================================
// CURAR Y DAÑAR VIDA
// ========================================

document.getElementById("curar-vida").addEventListener("click", function () {
    if (!personajeActual) {
        alert("Selecciona un personaje primero.");
        return;
    }

    const cantidad = obtenerCantidad("cantidad-vida");

    if (cantidad === null) return;

    personajeActual.hp_current = Math.min(
        personajeActual.hp_current + cantidad,
        personajeActual.hp_max
    );

    actualizarInterfaz();
    marcarCambios();
});

document.getElementById("danar-vida").addEventListener("click", function () {
    if (!personajeActual) {
        alert("Selecciona un personaje primero.");
        return;
    }

    const cantidad = obtenerCantidad("cantidad-vida");

    if (cantidad === null) return;

    personajeActual.hp_current = Math.max(
        personajeActual.hp_current - cantidad,
        0
    );

    actualizarInterfaz();
    marcarCambios();
});

// ========================================
// MODIFICAR RESISTENCIA
// ========================================

document.getElementById("curar-resistencia").addEventListener(
    "click",
    function () {
        if (!personajeActual) {
            alert("Selecciona un personaje primero.");
            return;
        }

        const cantidad = obtenerCantidad("cantidad-resistencia");

        if (cantidad === null) return;

        personajeActual.resistance += cantidad;

        actualizarInterfaz();
        marcarCambios();
    }
);

document.getElementById("danar-resistencia").addEventListener(
    "click",
    function () {
        if (!personajeActual) {
            alert("Selecciona un personaje primero.");
            return;
        }

        const cantidad = obtenerCantidad("cantidad-resistencia");

        if (cantidad === null) return;

        personajeActual.resistance = Math.max(
            personajeActual.resistance - cantidad,
            0
        );

        actualizarInterfaz();
        marcarCambios();
    }
);

// ========================================
// MOSTRAR MODIFICADORES
// ========================================

function mostrarModificadores() {
    listaModificadores.innerHTML = "";

    modificadores.forEach((modificador, indice) => {
        const elemento = document.createElement("div");
        elemento.className = "modificador-item";

        const informacion = document.createElement("span");

        informacion.textContent =
            `${modificador.name} (${modificador.stat}): ${modificador.value}`;

        const botonCambiar = document.createElement("button");
        botonCambiar.type = "button";
        botonCambiar.textContent = "Cambiar valor";

        botonCambiar.addEventListener("click", function () {
            cambiarValorModificador(indice);
        });

        const botonEliminar = document.createElement("button");
        botonEliminar.type = "button";
        botonEliminar.textContent = "Quitar";

        botonEliminar.addEventListener("click", function () {
            modificadores.splice(indice, 1);
            mostrarModificadores();
            marcarCambios();
        });

        elemento.appendChild(informacion);
        elemento.appendChild(botonCambiar);
        elemento.appendChild(botonEliminar);

        listaModificadores.appendChild(elemento);
    });
}

// ========================================
// CAMBIAR VALOR DE UN MODIFICADOR
// ========================================

function cambiarValorModificador(indice) {
    const modificador = modificadores[indice];

    const nuevoValor = prompt(
        "Introduce el nuevo valor del modificador:",
        modificador.value
    );

    if (nuevoValor === null) return;

    const valor = Number(nuevoValor);

    if (!Number.isInteger(valor)) {
        alert("El valor debe ser un número entero.");
        return;
    }

    modificador.value = valor;

    mostrarModificadores();
    marcarCambios();
}

// ========================================
// AÑADIR MODIFICADOR
// ========================================

formularioModificador.addEventListener("submit", function (evento) {
    evento.preventDefault();

    if (!personajeActual) {
        alert("Selecciona un personaje primero.");
        return;
    }

    const nombre = document.getElementById("nombre-modificador")
        .value.trim();

    const descripcion = document.getElementById("efecto-modificador")
        .value.trim();

    if (!nombre || !descripcion) {
        alert("Completa los datos del modificador.");
        return;
    }

    modificadores.push({
        name: nombre,
        stat: "resistance",
        description: descripcion,
        value: 0
    });

    formularioModificador.reset();

    mostrarModificadores();
    marcarCambios();
});

// ========================================
// NOTAS DE LA PARTIDA
// ========================================

notasPartida.addEventListener("input", marcarCambios);

// ========================================
// MARCAR CAMBIOS PENDIENTES
// ========================================

function marcarCambios() {
    estadoGuardado.textContent = "Hay cambios sin guardar.";
}

// ========================================
// GUARDAR ESTADO
// ========================================

document.getElementById("guardar-partida").addEventListener(
    "click",
    function () {
        if (!personajeActual) {
            alert("Selecciona un personaje primero.");
            return;
        }

        const datos = {
            character_id: personajeActual.id_character,
            hp_current: personajeActual.hp_current,
            resistance: personajeActual.resistance,
            modifiers: modificadores.map(modificador => ({
                name: modificador.name,
                stat: modificador.stat,
                description: modificador.description || "",
                value: modificador.value
            })),
            notes: notasPartida.value
        };

        showJSON(datos);

        estadoGuardado.textContent = "Estado preparado.";
    }
);
var selectorPersonajeMenu = document.getElementById("personaje");
var nombrePersonajeMenu = document.getElementById("nombre-personaje-menu");

selectorPersonajeMenu.addEventListener("change", function () {
    var opcion = selectorPersonajeMenu.options[selectorPersonajeMenu.selectedIndex];

    nombrePersonajeMenu.textContent =
        selectorPersonajeMenu.value ? opcion.textContent : "Personaje";
});

// ========================================
// INICIAR
// ========================================

limpiarInterfaz();
cargarPersonajes();


