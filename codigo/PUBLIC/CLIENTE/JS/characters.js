// ============================================================================
// characters.js - Listado de personajes del jugador (Wireframe 06 / Frente C)
// Lee sessionStorage (o characters.json), crea las tarjetas por DOM,
// gestiona estado vacío y usa el modal M1 al eliminar o deshabilitar.
// ============================================================================

(function () {
    "use strict";

    const RUTA_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    const CLAVE_STORAGE_PERSONAJES = "rpg_personajes_sesion_v1";
    const CLAVES_STORAGE_CAMPANAS = ["rpg_campanas_sesion_v1", "campanas"];
    const IMAGEN_POR_DEFECTO = "../IMG/personaje.png";

    const contenedorGrid = document.getElementById("listado-personajes");
    const seccionVacio = document.getElementById("estado-vacio");
    const contadorTexto = document.getElementById("contador-personajes");
    const cajaAviso = document.getElementById("personajes-aviso");
    const botonRecargar = document.getElementById("btn-recargar-mock");

    let personajesActuales = [];
    let usuarioActual = null;
    let personajePendiente = null;
    let elementoDisparadorModal = null;
    let modal = null;

    // ===== Utilidades =====
    function el(tag, clase, texto) {
        const nodo = document.createElement(tag);
        if (clase) { nodo.className = clase; }
        if (texto !== undefined) { nodo.textContent = texto; }
        return nodo;
    }

    function crearBoton(texto, clase, onClick, deshabilitado) {
        const btn = el("button", clase, texto);
        btn.type = "button";
        btn.disabled = Boolean(deshabilitado);
        btn.addEventListener("click", onClick);
        return btn;
    }

    // Funciones opcionales de otros scripts (forms.js / mocks)
    function mostrarJSON(datos) {
        if (typeof showJSON === "function") { showJSON(datos); }
    }

    function mismoId(a, b) {
        return Number(a.id_character) === Number(b.id_character);
    }

    function mostrarAviso(texto = "") {
        if (!cajaAviso) { return; }
        cajaAviso.textContent = texto;
        cajaAviso.hidden = !texto;
    }

    function actualizarVistaVacia() {
        const total = personajesActuales.length;
        if (contenedorGrid) { contenedorGrid.hidden = total === 0; }
        if (seccionVacio) { seccionVacio.hidden = total > 0; }
        if (contadorTexto) {
            contadorTexto.textContent = total + (total === 1 ? " PERSONAJE" : " PERSONAJES");
        }
    }

    function obtenerCampana(personaje) {
        const titulo = personaje && personaje.campaign && personaje.campaign.title;
        return { titulo: titulo || "Sin campaña", esSinCampana: !titulo };
    }

    function obtenerCampanasDePersonaje(personaje) {
        const campanas = new Map();

        function agregar(id, titulo) {
            const idNum = Number(id);
            if (idNum && !campanas.has(idNum)) {
                campanas.set(idNum, { id_campaign: idNum, title: titulo || "Campaña #" + idNum });
            }
        }

        if (personaje.campaign) {
            agregar(
                personaje.campaign.id_campaign || personaje.campaign.id,
                personaje.campaign.title || personaje.campaign.name
            );
        }

        try {
            const raw = CLAVES_STORAGE_CAMPANAS.map((k) => sessionStorage.getItem(k)).find(Boolean);
            const lista = raw ? JSON.parse(raw) : [];
            if (Array.isArray(lista)) {
                lista.forEach(function (camp) {
                    const jugadores = camp.characters || camp.players || [];
                    const participa = jugadores.some(function (j) {
                        const idJ = (typeof j === "object" && j !== null) ? (j.id_character || j.character_id || j.id) : j;
                        return Number(idJ) === Number(personaje.id_character);
                    });
                    if (participa) {
                        agregar(camp.id_campaign || camp.id, camp.title || camp.name);
                    }
                });
            }
        } catch (e) {
            // Ignorar si no hay mock de campañas en sessionStorage
        }

        return Array.from(campanas.values());
    }

    function resolverRutaImagen(imagen) {
        if (!imagen) {
            return IMAGEN_POR_DEFECTO;
        }
        const str = String(imagen);
        return /^(data:|http)|\//.test(str) ? str : "../IMG/characters/" + str;
    }

    // ===== Modal M1 de confirmación =====
    function construirModalConfirmacion() {
        if (modal) {
            return modal;
        }

        const backdrop = el("div", "pj-modal-backdrop");
        backdrop.hidden = true;
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");
        backdrop.setAttribute("aria-labelledby", "pj-modal-titulo");
        backdrop.innerHTML =
            '<div class="pj-modal">' +
                '<div class="pj-modal__cab">' +
                    '<h2 id="pj-modal-titulo" class="pj-modal__titulo"></h2>' +
                    '<button type="button" class="pj-modal__cerrar" aria-label="Cerrar ventana">×</button>' +
                "</div>" +
                '<div class="pj-modal__cuerpo">' +
                    '<p class="pj-modal__texto">Se borrará su ficha, su imagen y su inventario. ' +
                        "<b>Esta acción no se puede deshacer</b></p>" +
                    '<div class="pj-modal__campanas" hidden>' +
                        '<p class="pj-modal__aviso">Participa actualmente en estas campañas:</p>' +
                        '<ul class="pj-modal__lista-campanas"></ul>' +
                    "</div>" +
                "</div>" +
                '<div class="pj-modal__pie">' +
                    '<button type="button" class="btn btn--parchment pj-modal__cancelar">CANCELAR</button>' +
                    '<button type="button" class="btn btn--parchment pj-modal__deshabilitar" hidden>DESHABILITAR PERSONAJE</button>' +
                    '<button type="button" class="pj-modal__confirmar">ELIMINAR PERSONAJE</button>' +
                "</div>" +
            "</div>";
        document.body.appendChild(backdrop);

        const q = (sel) => backdrop.querySelector(sel);
        const titulo = q(".pj-modal__titulo");
        const bloqueCampanas = q(".pj-modal__campanas");
        const listaCampanas = q(".pj-modal__lista-campanas");
        const btnCancelar = q(".pj-modal__cancelar");
        const btnDeshabilitar = q(".pj-modal__deshabilitar");

        function cerrar() {
            backdrop.hidden = true;
            document.body.classList.remove("pj-modal-abierto");
            personajePendiente = null;
            if (elementoDisparadorModal) { elementoDisparadorModal.focus(); }
            elementoDisparadorModal = null;
        }

        // Cierra el modal, registra el JSON de la acción y la ejecuta sobre el personaje pendiente
        function ejecutar(accion, jsonDe) {
            const objetivo = personajePendiente;
            cerrar();
            if (objetivo) {
                mostrarJSON(jsonDe(objetivo));
                accion(objetivo);
            }
        }

        q(".pj-modal__cerrar").addEventListener("click", cerrar);
        btnCancelar.addEventListener("click", cerrar);
        btnDeshabilitar.addEventListener("click", () =>
            ejecutar(deshabilitarPersonaje, (pj) => ({ id: pj.id_character, disabled: true })));
        q(".pj-modal__confirmar").addEventListener("click", () =>
            ejecutar(eliminarPersonajeDefinitivamente, (pj) => ({ id: pj.id_character })));

        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) { cerrar(); } });
        document.addEventListener("keydown", (e) => {
            if (!backdrop.hidden && e.key === "Escape") { cerrar(); }
        });

        modal = {
            abrir: function (personaje, disparador, campanas) {
                personajePendiente = personaje;
                elementoDisparadorModal = disparador || null;

                titulo.textContent = "¿ELIMINAR A " + (personaje.name || "este personaje") + "?";

                listaCampanas.innerHTML = "";
                campanas.forEach(function (camp) {
                    listaCampanas.appendChild(el("li", "", camp.title || "Campaña #" + camp.id_campaign));
                });
                bloqueCampanas.hidden = campanas.length === 0;
                btnDeshabilitar.hidden = campanas.length === 0;

                backdrop.hidden = false;
                document.body.classList.add("pj-modal-abierto");
                btnCancelar.focus();
            }
        };
        return modal;
    }

    // ===== Tarjetas =====
    function crearTarjetaPersonaje(personaje) {
        const deshabilitado = Boolean(personaje.disabled);
        const infoCampana = obtenerCampana(personaje);

        const article = el("article", "pj-card" + (deshabilitado ? " pj-card--deshabilitada" : ""));
        article.dataset.id = personaje.id_character;

        // Cabecera: avatar + identidad
        const img = el("img", "pj-card__avatar");
        img.src = resolverRutaImagen(personaje.image);
        img.alt = "Retrato de " + (personaje.name || "personaje");
        img.loading = "lazy";
        img.addEventListener("error", function () {
            if (!img.dataset.fallback) {
                img.dataset.fallback = "1";
                img.src = IMAGEN_POR_DEFECTO;
            }
        });

        const avatarWrap = el("div", "pj-card__avatar-wrap");
        avatarWrap.appendChild(img);

        const identidad = el("div", "pj-card__identidad");
        identidad.appendChild(el("h2", "pj-card__nombre", personaje.name || "Sin nombre"));
        identidad.appendChild(el("p", "pj-card__subtitulo",
            "NV " + (personaje.level || 1) + " · " + (personaje.race || "Raza") + " · " + (personaje.class || "Clase")));

        const cab = el("div", "pj-card__cab");
        cab.appendChild(avatarWrap);
        cab.appendChild(identidad);

        // Cuerpo: campaña
        const cuerpo = el("div", "pj-card__cuerpo");
        cuerpo.appendChild(el("span", "pj-card__etiqueta", "Campaña"));
        cuerpo.appendChild(el("p",
            "pj-card__campana" + (infoCampana.esSinCampana ? " pj-card__campana--vacia" : ""),
            deshabilitado ? infoCampana.titulo + " · Deshabilitado" : infoCampana.titulo));

        // Acciones
        const acciones = el("div", "pj-card__acciones");
        acciones.appendChild(crearBoton("Ver", "pj-accion", () => accionVer(personaje)));
        acciones.appendChild(crearBoton("Editar", "pj-accion", () => accionEditar(personaje), deshabilitado));
        acciones.appendChild(crearBoton("PDF", "pj-accion", () => accionPdf(personaje), deshabilitado));

        if (deshabilitado) {
            acciones.appendChild(crearBoton("Habilitar", "pj-accion", () => habilitarPersonaje(personaje)));
        } else {
            const btnEliminar = crearBoton("Eliminar", "pj-accion pj-accion--eliminar",
                () => accionEliminar(personaje, btnEliminar));
            acciones.appendChild(btnEliminar);
        }

        article.appendChild(cab);
        article.appendChild(cuerpo);
        article.appendChild(acciones);
        return article;
    }

    function crearTarjetaCrear() {
        const enlace = el("a", "pj-card--crear");
        enlace.href = "personaje-form.html";

        const signo = el("span", "pj-card__mas", "+");
        signo.setAttribute("aria-hidden", "true");

        enlace.appendChild(signo);
        enlace.appendChild(el("span", "pj-card__crear-texto", "Crear personaje"));
        return enlace;
    }

    function renderizarListado() {
        contenedorGrid.innerHTML = "";
        personajesActuales.forEach((pj) => contenedorGrid.appendChild(crearTarjetaPersonaje(pj)));
        if (personajesActuales.length > 0) {
            contenedorGrid.appendChild(crearTarjetaCrear());
        }
        actualizarVistaVacia();
    }

    // ===== Acciones =====
    function accionVer(personaje) {
        if (typeof showJSON === "function") {
            showJSON(personaje);
        } else {
            window.location.href = "personaje-ficha.html?id=" + encodeURIComponent(personaje.id_character);
        }
    }

    function accionEditar(personaje) {
        window.location.href = "personaje-form.html?id=" + encodeURIComponent(personaje.id_character);
    }

    function accionPdf(personaje) {
        window.location.href = "construccion.html?seccion=" +
            encodeURIComponent("Exportar PDF (" + personaje.name + ")");
    }

    function accionEliminar(personaje, disparador) {
        construirModalConfirmacion().abrir(personaje, disparador, obtenerCampanasDePersonaje(personaje));
    }

    // Aplica la misma transformación a la lista en pantalla y a la guardada en sessionStorage
    function modificarLista(transformar) {
        personajesActuales = transformar(personajesActuales);

        try {
            const raw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
            const guardada = raw ? JSON.parse(raw) : personajesActuales;
            if (Array.isArray(guardada)) {
                sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(transformar(guardada)));
            }
        } catch (e) {
            // Ignorar error de storage
        }

        if (typeof guardarMock === "function") {
            guardarMock("characters", personajesActuales);
        }
        renderizarListado();
    }

    function cambiarEstado(personaje, deshabilitado) {
        modificarLista((lista) => lista.map((item) =>
            mismoId(item, personaje) ? Object.assign({}, item, { disabled: deshabilitado }) : item));
    }

    function habilitarPersonaje(personaje) {
        cambiarEstado(personaje, false);
        mostrarJSON({ id: personaje.id_character, disabled: false });
        mostrarAviso('Se ha vuelto a habilitar a "' + personaje.name + '".');
    }

    function deshabilitarPersonaje(personaje) {
        cambiarEstado(personaje, true);
        mostrarAviso('Se ha deshabilitado a "' + personaje.name +
            '". Seguirá en la lista en gris y no podrá asignarse a nuevas campañas.');
    }

    function eliminarPersonajeDefinitivamente(personaje) {
        modificarLista((lista) => lista.filter((item) => !mismoId(item, personaje)));
        mostrarAviso('Se ha eliminado a "' + personaje.name + '" de la vista actual.');
    }

    // ===== Carga de datos =====
    function aplicarLista(lista) {
        const seguro = Array.isArray(lista) ? lista : [];
        if (usuarioActual && usuarioActual.id !== undefined) {
            const propios = seguro.filter((pj) => pj.user_id === usuarioActual.id);
            personajesActuales = propios.length > 0 ? propios : seguro;
        } else {
            personajesActuales = seguro;
        }
        renderizarListado();
    }

    function cargarMockPersonajes(forzarDesdeArchivo) {
        mostrarAviso();

        if (forzarDesdeArchivo) {
            sessionStorage.removeItem(CLAVE_STORAGE_PERSONAJES);
        } else {
            try {
                const guardada = JSON.parse(sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES));
                if (Array.isArray(guardada)) {
                    aplicarLista(guardada);
                    return Promise.resolve();
                }
            } catch (e) {
                // Continuar al fetch
            }
        }

        return fetch(RUTA_MOCK_PERSONAJES)
            .then((resp) => {
                if (!resp.ok) { throw new Error("No se pudo cargar characters.json"); }
                return resp.json();
            })
            .then((datos) => {
                const lista = Array.isArray(datos) ? datos : [];
                sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(lista));
                aplicarLista(lista);
            })
            .catch((error) => {
                console.error("Error al cargar personajes mock:", error);
                personajesActuales = [];
                renderizarListado();
                mostrarAviso("No se han podido cargar los personajes desde el mock.");
            });
    }

    // ===== Inicio =====
    if (botonRecargar) {
        botonRecargar.addEventListener("click", () => cargarMockPersonajes(true));
    }

    if (window.sesionLista && typeof window.sesionLista.then === "function") {
        window.sesionLista.then(function (user) {
            usuarioActual = user;
            cargarMockPersonajes(false);
        });
    } else {
        cargarMockPersonajes(false);
    }
})();