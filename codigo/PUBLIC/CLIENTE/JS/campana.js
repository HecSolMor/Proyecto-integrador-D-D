// ============================================================================
// campana.js - Información de una campaña para el jugador (wireframes 13 y 17):
// campana.html?id=N. Resumen, partidas por fecha, el personaje con el que
// juega (o botón para asignar uno) y "Salir de la campaña" con confirmación.
// ============================================================================

(function () {
    var contenido = document.getElementById("contenido");
    var id = idDeLaUrl();
    var usuario = null;
    var datos = null; // { campaigns, characters, invitations, sessions }

    window.sesionLista
        .then(function (user) {
            usuario = user;
            return leerMocks(["campaigns", "characters", "invitations", "sessions"]);
        })
        .then(function (respuesta) {
            datos = respuesta;
            var campana = datos.campaigns.find(function (c) { return c.id_campaign === id; });
            var personaje = campana ? miPersonajeEn(datos.characters, usuario.id, id) : null;

            // Solo la ve quien juega en ella o ha aceptado la invitación (y no ha salido)
            if (!campana || (!personaje && !invitacionAceptada())) {
                mostrarNoEncontrado(contenido, "No participas en esta campaña.",
                    "campanas.html", "Volver a mis campañas");
                return;
            }

            pintar(campana, personaje);
        });

    function invitacionAceptada() {
        var haSalido = datos.characters.some(function (pj) {
            return pj.user_id === usuario.id &&
                (pj.left_campaigns || []).some(function (c) { return c.id === id; });
        });
        return !haSalido && datos.invitations.some(function (inv) {
            return inv.user_id === usuario.id && inv.campaign_id === id && inv.status === "accepted";
        });
    }

    function pintar(campana, personaje) {
        document.title = campana.title + " - D&D WEB";
        document.getElementById("migas-campana").textContent = campana.title;
        document.getElementById("campana-titulo").textContent = campana.title;
        document.getElementById("campana-sub").textContent =
            campana.system + " · " + campana.theme + " · DM: " + campana.dm_name +
            (personaje ? " · juegas con " + personaje.name : "");

        pintarPartidas(campana);

        document.getElementById("campana-dm").textContent = campana.dm_name;

        var info = document.getElementById("campana-info");
        [
            ["Sistema", campana.system],
            ["Temática", campana.theme],
            ["Estado", NOMBRE_ESTADO_CAMPANA[campana.status] || campana.status],
            ["Modalidad", NOMBRE_MODALIDAD[campana.modality] || campana.modality],
            ["Nivel", campana.level],
            ["Horario", campana.usual_schedule]
        ].forEach(function (fila) {
            info.append(crearEl("dt", "", fila[0]), crearEl("dd", "", fila[1]));
        });

        document.getElementById("campana-ambientacion").textContent = campana.setting;

        if (personaje) {
            pintarPersonaje(personaje);
        } else {
            pintarAsignar(campana);
        }

        if (campana.status !== "finished") {
            var salir = document.getElementById("btn-salir");
            salir.hidden = false;
            salir.addEventListener("click", function () {
                salirDeCampana(campana, personaje);
            });
        }
    }

    // ===== Partidas: próximas (de la más cercana a la más lejana) y jugadas (la última primero) =====
    function pintarPartidas(campana) {
        var partidas = datos.sessions
            .filter(function (s) { return s.campaign_id === campana.id_campaign; })
            .sort(function (a, b) { return a.session_date.localeCompare(b.session_date); });

        var proximas = partidas.filter(function (s) { return s.status === "planned"; });
        var jugadas = partidas.filter(function (s) { return s.status === "completed"; }).reverse();

        rellenarTabla("tabla-proximas", proximas, "No hay partidas programadas.");
        rellenarTabla("tabla-jugadas", jugadas, "Todavía no se ha jugado ninguna partida.");
    }

    function rellenarTabla(idTabla, partidas, textoVacio) {
        var cuerpo = document.getElementById(idTabla);

        if (partidas.length === 0) {
            var vacia = crearEl("tr");
            var celda = crearEl("td", "", textoVacio);
            celda.colSpan = 5;
            vacia.appendChild(celda);
            cuerpo.appendChild(vacia);
            return;
        }

        partidas.forEach(function (s) {
            var fecha = formatearFecha(s.session_date);
            var fila = crearEl("tr");

            var sesion = crearEl("td");
            var enlace = crearEl("a", "tabla__sesion", "Sesión " + s.session_number + " · " + s.title);
            enlace.href = "info-partida.html?id=" + s.id_session;
            sesion.appendChild(enlace);

            var acciones = crearEl("td");
            if (s.status === "completed") {
                acciones.appendChild(crearEl("span", "etiqueta", "Jugada"));
                acciones.append(" ");
            }
            var ver = crearEl("a", "btn btn--linea btn--sm", "Ver");
            ver.href = enlace.href;
            ver.setAttribute("aria-label", "Ver la sesión " + s.session_number);
            acciones.appendChild(ver);

            fila.append(sesion, crearEl("td", "", fecha.fecha), crearEl("td", "", fecha.hora),
                crearEl("td", "", s.location), acciones);
            cuerpo.appendChild(fila);
        });
    }

    // ===== Tu personaje =====
function pintarPersonaje(personaje) {
        var caja = document.getElementById("tu-personaje");
        var mini = crearEl("div", "mini-pj");
        var texto = crearEl("div");
        texto.append(crearEl("strong", "", personaje.name),
            crearEl("span", "", "Nv " + personaje.level + " · " + personaje.race + " · " + personaje.class));

        var img = imagenPersonaje(personaje);
        var rutaDefecto = "../IMG/personaje.png";

        if (!img || img.tagName !== "IMG") {
            img = crearEl("img");
            img.src = rutaDefecto;
            img.alt = "Retrato";
        } else {
            if (!img.getAttribute("src")) {
                img.src = rutaDefecto;
            }
            img.addEventListener("error", function () {
                if (img.dataset.fallbackAplicado) return;
                img.dataset.fallbackAplicado = "1";
                img.src = rutaDefecto;
            });
        }

        mini.append(img, texto);

        var ficha = crearEl("a", "enlace-flecha", "Ver ficha →");
        ficha.href = "personaje-ficha.html?id=" + personaje.id_character;
        caja.append(mini, ficha);
    }

    // Sin personaje: se elige uno libre de la lista del jugador
    function pintarAsignar(campana) {
        var caja = document.getElementById("tu-personaje");
        caja.appendChild(crearEl("p", "", "Aún no juegas con ningún personaje en esta campaña."));

        var libres = datos.characters.filter(function (pj) {
            return pj.user_id === usuario.id && !pj.disabled && !pj.campaign;
        });

        if (libres.length === 0) {
            caja.appendChild(crearEl("p", "", "No tienes personajes libres."));
            var crear = crearEl("a", "enlace-flecha", "Crear personaje →");
            crear.href = "personaje-form.html";
            caja.appendChild(crear);
            return;
        }

        var form = crearEl("form");
        form.noValidate = true;
        var campo = crearEl("div", "campo");
        var label = crearEl("label", "", "Elige un personaje");
        label.htmlFor = "character_id";
        var select = crearEl("select");
        select.id = "character_id";
        select.name = "character_id";
        select.required = true;
        select.dataset.label = "El personaje";
        select.appendChild(new Option("Selecciona…", ""));
        libres.forEach(function (pj) {
            select.appendChild(new Option(pj.name + " (Nv " + pj.level + " · " + pj.class + ")", pj.id_character));
        });
        campo.append(label, select);

        var boton = crearEl("button", "btn btn--gold btn--sm btn--bloque", "Asignar personaje");
        boton.type = "submit";
        form.append(campo, boton);
        caja.appendChild(form);

        form.addEventListener("submit", function (evento) {
            evento.preventDefault();
            if (!validateForm(form)) {
                return;
            }

            var characterId = Number(select.value);
            showJSON({ campaign_id: campana.id_campaign, character_id: characterId });

            var elegido = datos.characters.find(function (pj) { return pj.id_character === characterId; });
            elegido.campaign = { id: campana.id_campaign, title: campana.title };
            guardarMock("characters", datos.characters);
            window.location.reload();
        });
    }

var refsModalSalir = null;

    function construirModalSalir() {
        if (refsModalSalir) {
            return refsModalSalir;
        }

        var modal = crearEl("div", "modal-confirmacion");
        modal.hidden = true;
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "modal-salir-titulo");

        var caja = crearEl("div", "modal-confirmacion__caja");

        var cabecera = crearEl("div", "modal-confirmacion__cabecera");
        var titulo = crearEl("h2", "modal-confirmacion__titulo", "¿SALIR DE LA CAMPAÑA?");
        titulo.id = "modal-salir-titulo";

        var btnCerrar = crearEl("button", "modal-confirmacion__cerrar", "×");
        btnCerrar.type = "button";
        btnCerrar.setAttribute("aria-label", "Cerrar ventana");
        cabecera.append(titulo, btnCerrar);

        var cuerpo = crearEl("div", "modal-confirmacion__cuerpo");
        var textoCuerpo = crearEl("p");
        textoCuerpo.style.margin = "0";
        cuerpo.appendChild(textoCuerpo);

        var acciones = crearEl("div", "modal-confirmacion__acciones");
        var btnCancelar = crearEl("button", "modal-confirmacion__btn modal-confirmacion__btn--cancelar", "CANCELAR");
        btnCancelar.type = "button";

        var btnConfirmar = crearEl("button", "modal-confirmacion__btn modal-confirmacion__btn--confirmar", "SALIR DE LA CAMPAÑA");
        btnConfirmar.type = "button";
        acciones.append(btnCancelar, btnConfirmar);

        caja.append(cabecera, cuerpo, acciones);
        modal.appendChild(caja);
        document.body.appendChild(modal);

        var accionConfirmarActual = null;
        var disparadorAnterior = null;

        function cerrar() {
            modal.classList.remove("is-open");
            modal.hidden = true;
            document.body.classList.remove("modal-confirmacion-abierto");
            accionConfirmarActual = null;
            if (disparadorAnterior && typeof disparadorAnterior.focus === "function") {
                disparadorAnterior.focus();
            }
            disparadorAnterior = null;
        }

        btnCerrar.addEventListener("click", cerrar);
        btnCancelar.addEventListener("click", cerrar);

        btnConfirmar.addEventListener("click", function () {
            var fn = accionConfirmarActual;
            cerrar();
            if (typeof fn === "function") {
                fn();
            }
        });

        modal.addEventListener("click", function (evento) {
            if (evento.target === modal) {
                cerrar();
            }
        });

        document.addEventListener("keydown", function (evento) {
            if (!modal.hidden && evento.key === "Escape") {
                cerrar();
            }
        });

        refsModalSalir = {
            abrir: function (opciones) {
                disparadorAnterior = document.activeElement;
                titulo.textContent = opciones.titulo;
                textoCuerpo.innerHTML = "";
                textoCuerpo.append(
                    opciones.mensajePrincipal,
                    " ",
                    crearEl("strong", "", opciones.enfasis)
                );
                accionConfirmarActual = opciones.onConfirmar;
                modal.hidden = false;
                modal.classList.add("is-open");
                document.body.classList.add("modal-confirmacion-abierto");
                btnCancelar.focus();
            }
        };

        return refsModalSalir;
    }

    function ejecutarSalidaCampana(campana, personaje) {
        var idCampana = Number(campana.id_campaign);

        if (typeof showJSON === "function") {
            showJSON({
                campaign_id: idCampana,
                character_id: personaje ? personaje.id_character : null,
                user_id: usuario.id,
                status: "left"
            });
        }

        var tareas = [];

        if (personaje) {
            var entrada = (personaje.campaign && personaje.campaign.id)
                ? personaje.campaign
                : { id: idCampana, title: campana.title };

            personaje.left_campaigns = (personaje.left_campaigns || []).filter(function (c) {
                return c && Number(c.id) !== idCampana;
            });
            personaje.left_campaigns.push(entrada);
            personaje.campaign = null;

            tareas.push(Promise.resolve(guardarMock("characters", datos.characters)));
        }

        var invitacion = (datos.invitations || []).find(function (inv) {
            return Number(inv.user_id) === Number(usuario.id) && Number(inv.campaign_id) === idCampana;
        });
        if (invitacion) {
            invitacion.status = "left";
            invitacion.responded_at = new Date().toISOString().slice(0, 19).replace("T", " ");
            tareas.push(Promise.resolve(guardarMock("invitations", datos.invitations)));
        }

        Promise.all(tareas)
            .then(function () {
                window.location.href = "campanas.html";
            })
            .catch(function (err) {
                console.error("Error al salir de la campaña:", err);
            });
    }

    function salirDeCampana(campana, personaje) {
        var modal = construirModalSalir();
        var mensaje = personaje
            ? ("Dejarás de participar con " + personaje.name + " en «" + campana.title + "».")
            : ("Dejarás de participar en «" + campana.title + "» sin haber asignado personaje.");

        modal.abrir({
            titulo: "¿SALIR DE " + campana.title + "?",
            mensajePrincipal: mensaje,
            enfasis: "Esta acción marcará la campaña como abandonada en tu lista.",
            onConfirmar: function () {
                ejecutarSalidaCampana(campana, personaje);
            }
        });
    }
})();
