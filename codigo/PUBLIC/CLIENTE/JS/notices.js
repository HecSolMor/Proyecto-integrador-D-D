
// Esperar a que el documento HTML esté completamente cargado.
document.addEventListener("DOMContentLoaded", cargarAvisos);

// Ruta donde se encuentran los archivos JSON de prueba.
const RUTA_MOCK = "../../../MOCK/";

// Cargar las invitaciones, los personajes, las campañas y el usuario.
async function cargarAvisos() {

    // Obtener los elementos HTML donde se mostrarán los avisos.
    const lista = document.getElementById("listaInvitaciones");
    const contador = document.getElementById("contadorInvitaciones");

    try {

        // Solicitar todos los archivos JSON al mismo tiempo.
        const [
            respuestaUsuario,
            respuestaInvitaciones,
            respuestaPersonajes,
            respuestaCampanas
        ] = await Promise.all([
            fetch(RUTA_MOCK + "me.json"),
            fetch(RUTA_MOCK + "invitations.json"),
            fetch(RUTA_MOCK + "characters.json"),
            fetch(RUTA_MOCK + "campaigns.json")
        ]);

        // Comprobar que todas las peticiones se han realizado correctamente.
        if (
            !respuestaUsuario.ok ||
            !respuestaInvitaciones.ok ||
            !respuestaPersonajes.ok ||
            !respuestaCampanas.ok
        ) {
            throw new Error("No se pudieron cargar los datos.");
        }

        // Convertir las respuestas recibidas en objetos JavaScript.
        const datosUsuario = await respuestaUsuario.json();
        const invitaciones = await respuestaInvitaciones.json();
        const personajes = await respuestaPersonajes.json();
        const campanas = await respuestaCampanas.json();

        // Obtener los datos del usuario conectado.
        const usuario = datosUsuario.user;

        // Comprobar que el usuario tiene el rol de jugador.
        if (!usuario || usuario.role !== "player") {

            lista.innerHTML = `
                <p class="avisos__vacio">
                    No tienes permiso para consultar estas invitaciones.
                </p>
            `;

            contador.textContent = "0";
            return;
        }

        // Filtrar las invitaciones pendientes del usuario actual.
        const misInvitaciones = invitaciones.filter(inv =>
            inv.user_id === usuario.id &&
            inv.status === "pending"
        );

        // Obtener únicamente los personajes del usuario
        // que todavía no pertenecen a ninguna campaña.
        const personajesDisponibles = personajes.filter(personaje =>
            personaje.user_id === usuario.id &&
            personaje.campaign === null
        );

        // Actualizar el número de invitaciones pendientes.
        contador.textContent = misInvitaciones.length;

        // Mostrar un mensaje si no existen invitaciones pendientes.
        if (misInvitaciones.length === 0) {

            lista.innerHTML = `
                <p class="avisos__vacio">
                    No tienes invitaciones pendientes.
                </p>
            `;

            return;
        }

        // Limpiar la lista antes de mostrar las invitaciones.
        lista.innerHTML = "";

        // Recorrer todas las invitaciones del usuario.
        misInvitaciones.forEach(invitacion => {

            // Buscar la campaña relacionada con la invitación.
            const campana = campanas.find(c =>
                c.id_campaign === invitacion.campaign_id
            );

            // Crear una tarjeta HTML para cada invitación.
            const tarjeta = document.createElement("article");
            tarjeta.className = "invitacion";

            // Obtener el nombre de la campaña.
            const titulo = campana
                ? campana.title
                : `Campaña #${invitacion.campaign_id}`;

            // Construir el contenido de la tarjeta.
            tarjeta.innerHTML = `
                <div class="invitacion__cabecera">

                    <h3 class="invitacion__titulo">
                        INVITACIÓN · ${escaparHTML(titulo)}
                    </h3>

                    <span class="invitacion__estado">
                        PENDIENTE
                    </span>

                </div>

                <p class="invitacion__detalles">
                    Has recibido una invitación a la campaña
                    <strong>${escaparHTML(titulo)}</strong>.
                    <br>
                    ${escaparHTML(campana ? campana.system : "")}
                    · ${escaparHTML(campana ? campana.modality : "")}
                    · ${escaparHTML(invitacion.created_at)}
                </p>

                <div class="invitacion__acciones">

                    <button type="button" class="invitacion__aceptar">
                        ACEPTAR
                    </button>

                    <button type="button" class="invitacion__rechazar">
                        RECHAZAR
                    </button>

                </div>

                <div class="invitacion__selector">

                    <label for="personaje-${invitacion.id_invitation}">
                        ¿CON QUÉ PERSONAJE TE UNES?
                    </label>

                    <select id="personaje-${invitacion.id_invitation}">

                        <option value="">
                            -- Selecciona un personaje --
                        </option>

                        ${personajesDisponibles.map(personaje => `
                            <option value="${personaje.id_character}">
                                ${escaparHTML(personaje.name)}
                                · Nivel ${personaje.level}
                                · ${escaparHTML(personaje.race)}
                                · ${escaparHTML(personaje.class)}
                            </option>
                        `).join("")}

                    </select>

                    <button
                        type="button"
                        class="invitacion__aceptar invitacion__confirmar"
                    >
                        CONFIRMAR
                    </button>

                    <p class="invitacion__mensaje"></p>

                </div>
            `;

            // Añadir la tarjeta a la lista de invitaciones.
            lista.appendChild(tarjeta);

            // Obtener los botones y elementos de esta tarjeta.
            const botonAceptar = tarjeta.querySelector(
                ".invitacion__acciones .invitacion__aceptar"
            );

            const botonRechazar = tarjeta.querySelector(
                ".invitacion__rechazar"
            );

            const selector = tarjeta.querySelector(
                ".invitacion__selector"
            );

            const selectPersonaje = tarjeta.querySelector("select");

            const botonConfirmar = tarjeta.querySelector(
                ".invitacion__confirmar"
            );

            const mensaje = tarjeta.querySelector(
                ".invitacion__mensaje"
            );

            // Mostrar el selector cuando se pulsa el botón ACEPTAR.
            botonAceptar.addEventListener("click", () => {

                selector.classList.add("activo");

                // Comprobar si el jugador tiene personajes disponibles.
                if (personajesDisponibles.length === 0) {

                    mensaje.textContent =
                        "No tienes personajes disponibles sin campaña.";

                    selectPersonaje.disabled = true;
                    botonConfirmar.disabled = true;
                }
            });

            // Procesar la aceptación de una invitación.
            botonConfirmar.addEventListener("click", () => {

                // Obtener el identificador del personaje seleccionado.
                const characterId = Number(selectPersonaje.value);

                // Comprobar que se ha seleccionado un personaje.
                if (!characterId) {

                    mensaje.textContent =
                        "Debes seleccionar un personaje.";

                    return;
                }

                // Comprobar que el personaje pertenece al usuario
                // y que sigue estando disponible.
                const personajeValido = personajesDisponibles.find(
                    personaje => personaje.id_character === characterId
                );

                if (!personajeValido) {

                    mensaje.textContent =
                        "El personaje seleccionado no está disponible.";

                    return;
                }

                // Preparar el JSON con los datos de la aceptación.
                const resultado = {
                    invitation_id: invitacion.id_invitation,
                    character_id: characterId,
                    status: "accepted"
                };

                // Mostrar el resultado JSON en pantalla.
                showJSON(resultado);

                // Actualizar visualmente la tarjeta.
                marcarResuelta(tarjeta, "ACEPTADA");
            });

            // Procesar el rechazo de una invitación.
            botonRechazar.addEventListener("click", () => {

                // Preparar el JSON con los datos del rechazo.
                const resultado = {
                    invitation_id: invitacion.id_invitation,
                    status: "rejected"
                };

                // Mostrar el resultado JSON en pantalla.
                showJSON(resultado);

                // Actualizar visualmente la tarjeta.
                marcarResuelta(tarjeta, "RECHAZADA");
            });

        });

    } catch (error) {

        // Mostrar el error en la consola para facilitar su diagnóstico.
        console.error("Error al cargar avisos:", error);

        // Informar al usuario si no se pueden cargar los archivos.
        lista.innerHTML = `
            <p class="avisos__vacio">
                No se pudieron cargar las invitaciones.
                Comprueba que estás utilizando un servidor local.
            </p>
        `;
    }
}


// Marcar una invitación como resuelta y actualizar su tarjeta.
function marcarResuelta(tarjeta, texto) {

    // Añadir una clase CSS para cambiar el aspecto de la tarjeta.
    tarjeta.classList.add("resuelta");

    // Mostrar el nuevo estado de la invitación.
    tarjeta.querySelector(".invitacion__estado").textContent = texto;

    // Ocultar los botones y el selector después de responder.
    tarjeta.querySelector(".invitacion__acciones").remove();
    tarjeta.querySelector(".invitacion__selector").remove();

    // Contar las invitaciones que todavía están pendientes.
    const pendientes = document.querySelectorAll(
        ".invitacion:not(.resuelta)"
    ).length;

    // Actualizar el contador de invitaciones pendientes.
    document.getElementById("contadorInvitaciones").textContent =
        pendientes;
}


// Escapar caracteres especiales para evitar interpretar los datos como HTML.
function escaparHTML(valor) {

    return String(valor ?? "").replace(/[&<>"']/g, caracter => {

        // Relacionar cada carácter especial con su entidad HTML.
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



