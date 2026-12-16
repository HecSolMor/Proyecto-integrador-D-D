// ============================================================================
// info-partida.js - Información de una partida: info-partida.html?id=S
// Jugada: datos y el resumen escrito por el jugador.
// Por jugar: datos y botón "Jugar partida" (abre partida.html?id=S).
// ============================================================================

(function () {
    var contenido = document.getElementById("contenido");
    var id = idDeLaUrl();

    window.sesionLista
        .then(function (usuario) {
            return leerMocks(["sessions", "campaigns", "characters", "invitations"]).then(function (datos) {
                var partida = datos.sessions.find(function (s) { return s.id_session === id; });
                var campana = partida && datos.campaigns.find(function (c) {
                    return c.id_campaign === partida.campaign_id;
                });
                var personaje = campana ? miPersonajeEn(datos.characters, usuario.id, campana.id_campaign) : null;
                var invitado = campana && datos.invitations.some(function (inv) {
                    return inv.user_id === usuario.id && inv.campaign_id === campana.id_campaign && inv.status === "accepted";
                });

                if (!campana || (!personaje && !invitado)) {
                    mostrarNoEncontrado(contenido, "No encontramos esa partida en tus campañas.",
                        "campanas.html", "Volver a mis campañas");
                    return;
                }

                pintar(partida, campana, personaje);
            });
        });

    function pintar(partida, campana, personaje) {
        var jugada = partida.status === "completed";
        var fecha = formatearFecha(partida.session_date);
        var urlCampana = "campana.html?id=" + campana.id_campaign;

        document.title = partida.title + " - D&D WEB";
        var migasCampana = document.getElementById("migas-campana");
        migasCampana.textContent = campana.title;
        migasCampana.href = urlCampana;
        document.getElementById("migas-sesion").textContent = "Sesión " + partida.session_number;
        document.getElementById("partida-titulo").textContent = partida.title;
        document.getElementById("partida-sub").textContent =
            fecha.fecha + " · " + fecha.hora + " · " + partida.location;

        document.getElementById("partida-descripcion").textContent = partida.description || "Sin descripción.";

        var info = document.getElementById("partida-info");
        [
            ["Sesión", partida.session_number],
            ["Fecha", fecha.fecha],
            ["Hora", fecha.hora],
            ["Lugar", partida.location],
            ["Estado", jugada ? "Jugada" : "Por jugar"]
        ].forEach(function (fila) {
            info.append(crearEl("dt", "", fila[0]), crearEl("dd", "", fila[1]));
        });

        var cajaPj = document.getElementById("partida-personaje");
        if (personaje) {
            var enlace = crearEl("a", "enlace-flecha", personaje.name + " →");
            enlace.href = "personaje-ficha.html?id=" + personaje.id_character;
            cajaPj.appendChild(enlace);
        } else {
            cajaPj.appendChild(crearEl("p", "", "Aún no has elegido personaje."));
        }

        var aviso = document.getElementById("partida-aviso");

        if (jugada) {
            document.getElementById("caja-resumen").hidden = false;
            document.getElementById("partida-resumen").textContent =
                partida.summary || "No escribiste ningún resumen en esta partida.";
            return;
        }

        if (personaje) {
            var jugar = document.getElementById("btn-jugar");
            jugar.href = "partida.html?id=" + partida.id_session;
            jugar.hidden = false;
        } else {
            aviso.hidden = false;
            aviso.appendChild(crearEl("p", "", "Para jugar esta partida necesitas un personaje en la campaña."));
            var asignar = crearEl("a", "enlace-flecha", "Elegir personaje →");
            asignar.href = urlCampana;
            aviso.appendChild(asignar);
        }
    }
})();
