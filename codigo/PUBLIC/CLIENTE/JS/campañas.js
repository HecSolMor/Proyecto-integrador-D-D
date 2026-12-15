
/* =========================================
   MIS CAMPAÑAS
   RPG Manager
========================================= */

document.addEventListener("DOMContentLoaded", cargarCampanas);

const RUTA_MOCK = "../../../MOCK/";

let campanasJugador = [];
let campanasDisponibles = [];
let personajesDisponibles = [];

let filtroActual = "todas";
let ocultarTerminadas = false;

/* Cargar datos */
async function cargarCampanas() {
    const lista = document.getElementById("listaCampanas");

    try {
        const [respuestaUsuario, respuestaCampanas, respuestaPersonajes] =
            await Promise.all([
                fetch(RUTA_MOCK + "me.json"),
                fetch(RUTA_MOCK + "campaigns.json"),
                fetch(RUTA_MOCK + "characters.json")
            ]);

        if (!respuestaUsuario.ok ||
            !respuestaCampanas.ok ||
            !respuestaPersonajes.ok) {
            throw new Error("No se pudieron cargar los datos.");
        }

        const datosUsuario = await respuestaUsuario.json();
        const campanas = await respuestaCampanas.json();
        const personajes = await respuestaPersonajes.json();

        const usuarioId = Number(datosUsuario.user.id);

        /* Personajes del jugador */
        const personajesUsuario = personajes.filter(personaje =>
            Number(personaje.user_id) === usuarioId
        );

        /* Personajes que ya pertenecen a una campaña */
        const personajesJugador = personajesUsuario.filter(personaje =>
            personaje.campaign !== null &&
            personaje.campaign !== undefined
        );

        /* Personajes que todavía no pertenecen a ninguna campaña */
        personajesDisponibles = personajesUsuario.filter(personaje =>
            personaje.campaign === null ||
            personaje.campaign === undefined
        );

        /* Campañas en las que participa el jugador */
        campanasJugador = campanas
            .map(campana => {
                const personajesCampana = personajesJugador.filter(personaje =>
                    Number(personaje.campaign.id) ===
                    Number(campana.id_campaign)
                );

                return {
                    ...campana,
                    personajes: personajesCampana
                };
            })
            .filter(campana => campana.personajes.length > 0);

        /* Campañas públicas abiertas a las que todavía no pertenece */
        campanasDisponibles = campanas.filter(campana => {
            const yaParticipa = campanasJugador.some(actual =>
                Number(actual.id_campaign) ===
                Number(campana.id_campaign)
            );

            return (
                !yaParticipa &&
                campana.visibility === "public" &&
                String(campana.status).toLowerCase() === "recruiting" &&
                Number(campana.available_slots) > 0
            );
        });

        console.log("Mis campañas:", campanasJugador);
        console.log("Campañas disponibles:", campanasDisponibles);
        console.log("Personajes disponibles:", personajesDisponibles);

        /* Filtros */
        document.getElementById("filtroTodas")
            .addEventListener("click", () => cambiarFiltro("todas"));

        document.getElementById("filtroActivas")
            .addEventListener("click", () => cambiarFiltro("activas"));

        document.getElementById("filtroTerminadas")
            .addEventListener("click", () => cambiarFiltro("terminadas"));

        document.getElementById("ocultarTerminadas")
            .addEventListener("change", evento => {
                ocultarTerminadas = evento.target.checked;
                mostrarCampanas();
            });

        /* Acciones de las tarjetas */
        lista.addEventListener("click", evento => {
            const botonSalir = evento.target.closest(".campana-card__salir");

            if (botonSalir) {
                salirCampana(
                    Number(botonSalir.dataset.campaignId),
                    Number(botonSalir.dataset.characterId)
                );
                return;
            }

            const botonAceptar = evento.target.closest(".campana-card__aceptar");

            if (botonAceptar) {
                const tarjeta = botonAceptar.closest(".campana-card");
                const selector = tarjeta.querySelector(".campana-card__selector");

                aceptarCampana(
                    Number(botonAceptar.dataset.campaignId),
                    Number(selector.value)
                );
            }
        });

        mostrarCampanas();

    } catch (error) {
        console.error("Error al cargar campañas:", error);

        lista.innerHTML = `
            <p class="campanas__cargando">
                No se pudieron cargar las campañas.
            </p>
        `;
    }
}

/* Cambiar filtro */
function cambiarFiltro(filtro) {
    filtroActual = filtro;

    document.querySelectorAll(".campanas__filtro").forEach(boton => {
        boton.classList.remove("activo");
    });

    const botones = {
        todas: "filtroTodas",
        activas: "filtroActivas",
        terminadas: "filtroTerminadas"
    };

    document.getElementById(botones[filtro])
        .classList.add("activo");

    mostrarCampanas();
}

/* Comprobar si una campaña ha terminado */
function esTerminada(campana) {
    const estado = String(campana.status || "").toLowerCase();

    return ["finished", "completed", "ended", "terminada"]
        .includes(estado);
}

/* Mostrar campañas */
function mostrarCampanas() {
    const lista = document.getElementById("listaCampanas");
    const mensajeVacio = document.getElementById("sinCampanas");

    const activas = campanasJugador.filter(campana =>
        !esTerminada(campana)
    );

    const terminadas = campanasJugador.filter(esTerminada);

    document.getElementById("contadorTodas").textContent =
        campanasJugador.length;

    document.getElementById("contadorActivas").textContent =
        activas.length;

    document.getElementById("contadorTerminadas").textContent =
        terminadas.length;

    let resultado = campanasJugador;

    if (filtroActual === "activas") {
        resultado = activas;
    }

    if (filtroActual === "terminadas") {
        resultado = terminadas;
    }

    if (ocultarTerminadas) {
        resultado = resultado.filter(campana => !esTerminada(campana));
    }

    /* Las campañas disponibles aparecen en Todas y Activas */
    const mostrarDisponibles =
        filtroActual !== "terminadas" && !ocultarTerminadas;

    const tarjetasJugador = resultado.map(crearTarjeta).join("");

    const tarjetasDisponibles = mostrarDisponibles
        ? campanasDisponibles.map(crearTarjetaDisponible).join("")
        : "";

    if (resultado.length === 0 && !tarjetasDisponibles) {
        lista.innerHTML = "";
        mensajeVacio.hidden = false;
        return;
    }

    mensajeVacio.hidden = true;

    lista.innerHTML = tarjetasJugador + tarjetasDisponibles;
}

/* Crear tarjeta de campaña del jugador */
function crearTarjeta(campana) {
    const terminada = esTerminada(campana);
    const personajes = campana.personajes || [];

    const nombresPersonajes = personajes.map(personaje => `
        <p>• ${escaparHTML(personaje.name)}</p>
    `).join("");

    const botonesSalir = terminada || personajes.length === 0
        ? ""
        : `
            <button
                type="button"
                class="campana-card__salir"
                data-campaign-id="${campana.id_campaign}"
                data-character-id="${personajes[0].id_character}">
                SALIR
            </button>
        `;

    return `
        <article class="campana-card">

            <div class="campana-card__cabecera">
                <div class="campana-card__titulo">
                    <h2>${escaparHTML(campana.title)}</h2>

                    <span class="campana-card__estado ${
                        terminada
                            ? "campana-card__estado--terminada"
                            : "campana-card__estado--activa"
                    }">
                        ${terminada ? "TERMINADA" : "ACTIVA"}
                    </span>
                </div>
            </div>

            <div class="campana-card__contenido">

                <p class="campana-card__dato">
                    <strong>${personajes.length}</strong>
                    ${personajes.length === 1 ? "personaje" : "personajes"}
                </p>

                <div class="campana-card__personajes">
                    <p><strong>TUS PERSONAJES</strong></p>
                    ${nombresPersonajes}
                </div>

                ${botonesSalir}

            </div>
        </article>
    `;
}

/* Crear tarjeta de campaña disponible */
function crearTarjetaDisponible(campana) {
    const opcionesPersonajes = personajesDisponibles.map(personaje => `
        <option value="${personaje.id_character}">
            ${escaparHTML(personaje.name)}
        </option>
    `).join("");

    const selector = personajesDisponibles.length > 0
        ? `
            <label>
                Elegir personaje:
                <select class="campana-card__selector">
                    ${opcionesPersonajes}
                </select>
            </label>

            <button
                type="button"
                class="campana-card__aceptar"
                data-campaign-id="${campana.id_campaign}">
                ACEPTAR CAMPAÑA
            </button>
        `
        : `
            <p>No tienes personajes disponibles para unirte.</p>
        `;

    return `
        <article class="campana-card campana-card--disponible">

            <div class="campana-card__cabecera">
                <div class="campana-card__titulo">
                    <h2>${escaparHTML(campana.title)}</h2>

                    <span class="campana-card__estado campana-card__estado--activa">
                        DISPONIBLE
                    </span>
                </div>
            </div>

            <div class="campana-card__contenido">

                <p>${escaparHTML(campana.theme || "Aventura")}</p>

                <p>
                    Plazas disponibles:
                    <strong>${Number(campana.available_slots)}</strong>
                </p>

                <div class="campana-card__aceptar-contenido">
                    ${selector}
                </div>

            </div>
        </article>
    `;
}

/* Aceptar una campaña */
function aceptarCampana(campaignId, characterId) {
    const personaje = personajesDisponibles.find(actual =>
        Number(actual.id_character) === characterId
    );

    const campana = campanasDisponibles.find(actual =>
        Number(actual.id_campaign) === campaignId
    );

    if (!personaje || !campana) {
        alert("Selecciona un personaje válido.");
        return;
    }

    const confirmar = confirm(
        `¿Quieres unirte a "${campana.title}" con ${personaje.name}?`
    );

    if (!confirmar) return;

    showJSON({
        campaign_id: campaignId,
        character_id: characterId
    });
}

/* Salir de una campaña */
function salirCampana(campaignId, characterId) {
    const confirmar = confirm(
        "¿Estás seguro de que quieres salir de esta campaña con este personaje?"
    );

    if (!confirmar) return;

    showJSON({
        campaign_id: campaignId,
        character_id: characterId
    });
}

/* Evitar insertar HTML no seguro */
function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caracter => {
        const entidades = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entidades[caracter];
    });
}





