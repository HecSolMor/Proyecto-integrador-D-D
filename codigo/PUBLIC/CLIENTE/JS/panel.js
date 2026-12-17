// ============================================================================
// panel.js - Panel según el rol. Jugador (wireframe 04): próximas partidas,
// sus personajes, avisos y campañas; sin personajes, «Empieza tu primera
// aventura» (wireframe V1). El DM de momento solo tiene accesos (Sprint 2).
// Necesita api.js, utilidades.js y cabecera.js.
// ============================================================================

(function () {
    var LEAD = {
        dm: "Tus campañas y próximas partidas.",
        player: "Esto es lo que tienes pendiente."
    };

    window.sesionLista.then(function (user) {
        // Quita los bloques de los demás roles (no basta con ocultarlos con CSS)
        document.querySelectorAll("[data-role]").forEach(function (bloque) {
            if (bloque.tagName !== "BODY" && bloque.dataset.role !== user.role) {
                bloque.remove();
            }
        });

        document.getElementById("panel-nombre").textContent = user.name;
        document.getElementById("panel-lead").textContent = LEAD[user.role];

        if (user.role === "player") {
            leerMocks(["characters", "campaigns", "invitations", "sessions"])
                .then(function (datos) {
                    pintarJugador(user, datos);
                })
                .catch(function () {
                    document.getElementById("panel-partidas").appendChild(
                        crearEl("li", "aviso-vacio", "No se pudieron cargar tus datos. Recarga la página."));
                });
        }
    });

    function pintarJugador(user, datos) {
        var misPersonajes = datos.characters.filter(function (pj) {
            return pj.user_id === user.id;
        });

        if (misPersonajes.length === 0) {
            document.getElementById("panel-jugador").hidden = true;
            document.getElementById("panel-vacio").hidden = false;
            document.getElementById("panel-lead").textContent = "Todo listo para empezar.";
            return;
        }

        // Campañas en las que juega con alguno de sus personajes
        var misCampanas = datos.campaigns.filter(function (c) {
            return miPersonajeEn(datos.characters, user.id, c.id_campaign);
        });

        pintarPartidas(user, datos);
        pintarPersonajes(misPersonajes.slice(0, 3));
        pintarAvisos(user, datos);
        pintarCampanas(user, datos, misCampanas);
    }

    function campanaPorId(datos, id) {
        return datos.campaigns.find(function (c) {
            return c.id_campaign === id;
        });
    }

    // Partidas sin jugar de sus campañas, la más cercana primero. «Ver» lleva a
    // la información de la partida, donde está el botón «Jugar partida».
    function pintarPartidas(user, datos) {
        var lista = document.getElementById("panel-partidas");
        var proximas = datos.sessions.filter(function (s) {
            return s.status === "planned" && miPersonajeEn(datos.characters, user.id, s.campaign_id);
        }).sort(function (a, b) {
            return a.session_date.localeCompare(b.session_date);
        }).slice(0, 3);

        if (proximas.length === 0) {
            var vacio = crearEl("li", "aviso-vacio");
            vacio.appendChild(crearEl("p", "", "No tienes partidas programadas."));
            var enlace = crearEl("a", "enlace-flecha", "Ver mis campañas →");
            enlace.href = "campanas.html";
            vacio.appendChild(enlace);
            lista.appendChild(vacio);
            return;
        }

        proximas.forEach(function (partida) {
            var campana = campanaPorId(datos, partida.campaign_id);
            var personaje = miPersonajeEn(datos.characters, user.id, partida.campaign_id);
            var fecha = new Date(partida.session_date.replace(" ", "T"));

            var fila = crearEl("li", "partida-fila");

            var bloque = crearEl("div", "fecha-bloque");
            bloque.appendChild(crearEl("span", "", fecha.toLocaleDateString("es-ES", { weekday: "short" })));
            bloque.appendChild(crearEl("strong", "", String(fecha.getDate())));

            var info = crearEl("div", "partida-fila__info");
            info.appendChild(crearEl("strong", "", campana.title + " · Sesión " + partida.session_number));
            info.appendChild(crearEl("span", "", formatearFecha(partida.session_date).hora + " · " +
                partida.location + " · " + NOMBRE_MODALIDAD[campana.modality]));

            var ver = crearEl("a", "btn btn--linea btn--sm", "Ver");
            ver.href = "info-partida.html?id=" + partida.id_session;
            ver.setAttribute("aria-label", "Ver la sesión " + partida.session_number + " de " + campana.title);

            fila.append(bloque, info, crearEl("span", "etiqueta", personaje.name), ver);
            lista.appendChild(fila);
        });
    }

    // Misma tarjeta que Mis personajes, con «Ver» y «PDF» como en el wireframe
    function pintarPersonajes(personajes) {
        var grid = document.getElementById("panel-personajes");

        personajes.forEach(function (pj) {
            var tarjeta = crearEl("article", "pj-card" + (pj.disabled ? " pj-card--deshabilitado" : ""));

            var cab = crearEl("div", "pj-card__cab");
            var avatar = crearEl("div", "pj-card__avatar-wrap");
            var img = imagenPersonaje(pj, "pj-card__avatar");
            var rutaDefecto = "../IMG/personaje.png"; 

            if (!img || img.tagName !== "IMG") {
                img = crearEl("img", "pj-card__avatar");
                img.src = rutaDefecto;
                img.alt = "Avatar por defecto de " + pj.name;
            } else {
                if (!img.getAttribute("src")) {
                    img.src = rutaDefecto;
                }
                img.alt = img.alt || ("Avatar de " + pj.name);
                img.addEventListener("error", function () {
                    if (img.dataset.fallbackAplicado) return;
                    img.dataset.fallbackAplicado = "1";
                    img.src = rutaDefecto;
                });
            }

            avatar.appendChild(img);
            var identidad = crearEl("div", "pj-card__identidad");
            identidad.appendChild(crearEl("h3", "pj-card__nombre", pj.name));
            identidad.appendChild(crearEl("p", "pj-card__subtitulo",
                "NV " + pj.level + " · " + pj.race + " · " + pj.class));
            cab.append(avatar, identidad);

            var cuerpo = crearEl("div", "pj-card__cuerpo");
            cuerpo.appendChild(crearEl("span", "pj-card__etiqueta", "Campaña"));
            cuerpo.appendChild(crearEl("p", "pj-card__campana" + (pj.campaign ? "" : " pj-card__campana--vacia"),
                pj.campaign ? pj.campaign.title : "Sin campaña"));
            if (pj.disabled) {
                cuerpo.appendChild(crearEl("p", "pj-card__deshabilitado", "Deshabilitado"));
            }

            var acciones = crearEl("div", "pj-card__acciones");
            var ver = crearEl("a", "pj-accion", "Ver");
            ver.href = "personaje-ficha.html?id=" + pj.id_character;
            var pdf = crearEl("a", "pj-accion", "PDF");
            pdf.href = "construccion.html?seccion=Ficha%20en%20PDF";
            acciones.append(ver, pdf);

            tarjeta.append(cab, cuerpo, acciones);
            grid.appendChild(tarjeta);
        });
    }

    function pintarAvisos(user, datos) {
        var lista = document.getElementById("panel-avisos");
        var pendientes = datos.invitations.filter(function (inv) {
            return inv.user_id === user.id && inv.status === "pending";
        });

        if (pendientes.length === 0) {
            lista.appendChild(crearEl("li", "panel-lista__nota", "No tienes avisos nuevos."));
            return;
        }

        var numero = document.getElementById("panel-avisos-num");
        numero.textContent = pendientes.length + (pendientes.length === 1 ? " nuevo" : " nuevos");
        numero.hidden = false;

        pendientes.forEach(function (inv) {
            var campana = campanaPorId(datos, inv.campaign_id);
            var li = crearEl("li", "panel-aviso");
            var texto = crearEl("p");
            texto.append(crearEl("strong", "", campana.dm_name), " te invita a la campaña ",
                crearEl("strong", "", campana.title), ".");
            var responder = crearEl("a", "btn btn--linea btn--sm", "Responder");
            responder.href = "avisos.html";
            li.append(texto, crearEl("span", "panel-lista__nota", formatearFecha(inv.created_at).fecha), responder);
            lista.appendChild(li);
        });
    }

    function pintarCampanas(user, datos, campanas) {
        var lista = document.getElementById("panel-campanas");

        if (campanas.length === 0) {
            lista.appendChild(crearEl("li", "panel-lista__nota", "Todavía no juegas en ninguna campaña."));
            return;
        }

        campanas.forEach(function (c) {
            var personaje = miPersonajeEn(datos.characters, user.id, c.id_campaign);
            var li = crearEl("li");
            var titulo = crearEl("a", "panel-lista__titulo", c.title);
            titulo.href = "campana.html?id=" + c.id_campaign;
            li.append(titulo, crearEl("span", "panel-lista__nota",
                "DM: " + c.dm_name + " · juegas con " + personaje.name));
            lista.appendChild(li);
        });
    }
})();
