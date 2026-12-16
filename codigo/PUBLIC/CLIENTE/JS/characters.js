// ============================================================================
// characters.js - Listado de personajes del jugador (Wireframe 06 / Frente C)
// Lee sessionStorage (o characters.json), crea las tarjetas por DOM,
// gestiona estado vacío y usa el modal M1 al eliminar.
// ============================================================================

(function () {
    var RUTA_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    var CLAVE_STORAGE_PERSONAJES = "rpg_personajes_sesion_v1";
    var IMAGEN_POR_DEFECTO = "../IMG/characters/default.png";

    var contenedorGrid = document.getElementById("listado-personajes");
    var seccionVacio = document.getElementById("estado-vacio");
    var contadorTexto = document.getElementById("contador-personajes");
    var cajaAviso = document.getElementById("personajes-aviso");
    var botonRecargar = document.getElementById("btn-recargar-mock");

    var personajesActuales = [];
    var usuarioActual = null;
    var personajePendienteEliminar = null;
    var elementoDisparadorModal = null;
    var refsModal = null;

    function mostrarAviso(texto) {
        if (!cajaAviso) {
            return;
        }
        if (!texto) {
            cajaAviso.textContent = "";
            cajaAviso.hidden = true;
            return;
        }
        cajaAviso.textContent = texto;
        cajaAviso.hidden = false;
    }

    function actualizarContador() {
        if (!contadorTexto) {
            return;
        }
        var total = personajesActuales.length;
        contadorTexto.textContent = total + (total === 1 ? " PERSONAJE" : " PERSONAJES");
    }

    function actualizarVistaVacia() {
        var tienePersonajes = personajesActuales.length > 0;
        if (contenedorGrid) {
            contenedorGrid.hidden = !tienePersonajes;
        }
        if (seccionVacio) {
            seccionVacio.hidden = tienePersonajes;
        }
        actualizarContador();
    }

    function obtenerCampana(personaje) {
        if (personaje && personaje.campaign && personaje.campaign.title) {
            return {
                titulo: personaje.campaign.title,
                esSinCampana: false
            };
        }
        return {
            titulo: "Sin campaña",
            esSinCampana: true
        };
    }

    function resolverRutaImagen(imagen) {
        if (!imagen) {
            return IMAGEN_POR_DEFECTO;
        }
        var str = String(imagen);
        if (str.indexOf("/") !== -1 || str.indexOf("data:") === 0 || str.indexOf("http") === 0) {
            return str;
        }
        return "../IMG/characters/" + str;
    }

    // ===== Modal M1 de confirmación =====
    function construirModalConfirmacion() {
        if (refsModal) {
            return refsModal;
        }

        var backdrop = document.createElement("div");
        backdrop.className = "pj-modal-backdrop";
        backdrop.hidden = true;
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");
        backdrop.setAttribute("aria-labelledby", "pj-modal-titulo");

        var dialog = document.createElement("div");
        dialog.className = "pj-modal";

        var cabecera = document.createElement("div");
        cabecera.className = "pj-modal__cab";

        var titulo = document.createElement("h2");
        titulo.id = "pj-modal-titulo";
        titulo.className = "pj-modal__titulo";
        titulo.textContent = "ELIMINAR PERSONAJE";

        var btnCerrar = document.createElement("button");
        btnCerrar.type = "button";
        btnCerrar.className = "pj-modal__cerrar";
        btnCerrar.setAttribute("aria-label", "Cerrar ventana");
        btnCerrar.textContent = "×";

        cabecera.appendChild(titulo);
        cabecera.appendChild(btnCerrar);

        var cuerpo = document.createElement("div");
        cuerpo.className = "pj-modal__cuerpo";

        var mensaje = document.createElement("p");
        mensaje.className = "pj-modal__texto";

        cuerpo.appendChild(mensaje);

        var pie = document.createElement("div");
        pie.className = "pj-modal__pie";

        var btnCancelar = document.createElement("button");
        btnCancelar.type = "button";
        btnCancelar.className = "btn btn--parchment pj-modal__cancelar";
        btnCancelar.textContent = "CANCELAR";

        var btnConfirmar = document.createElement("button");
        btnConfirmar.type = "button";
        btnConfirmar.className = "pj-modal__confirmar";
        btnConfirmar.textContent = "ELIMINAR PERSONAJE";

        pie.appendChild(btnCancelar);
        pie.appendChild(btnConfirmar);

        dialog.appendChild(cabecera);
        dialog.appendChild(cuerpo);
        dialog.appendChild(pie);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        function cerrarModal() {
            backdrop.hidden = true;
            document.body.classList.remove("pj-modal-abierto");
            personajePendienteEliminar = null;
            if (elementoDisparadorModal && typeof elementoDisparadorModal.focus === "function") {
                elementoDisparadorModal.focus();
            }
            elementoDisparadorModal = null;
        }

        function confirmarBorrado() {
            if (!personajePendienteEliminar) {
                cerrarModal();
                return;
            }
            var objetivo = personajePendienteEliminar;
            var idObjetivo = objetivo.id_character;

            cerrarModal();

            if (typeof showJSON === "function") {
                showJSON({ id: idObjetivo });
            }

            eliminarPersonajeDefinitivamente(objetivo);
        }

        btnCerrar.addEventListener("click", cerrarModal);
        btnCancelar.addEventListener("click", cerrarModal);
        btnConfirmar.addEventListener("click", confirmarBorrado);

        backdrop.addEventListener("click", function (evento) {
            if (evento.target === backdrop) {
                cerrarModal();
            }
        });

        document.addEventListener("keydown", function (evento) {
            if (!backdrop.hidden && evento.key === "Escape") {
                cerrarModal();
            }
        });

        refsModal = {
            abrir: function (personaje, disparador) {
                var nombrePj = (personaje && personaje.name) ? personaje.name : "este personaje";
                personajePendienteEliminar = personaje || null;
                elementoDisparadorModal = disparador || null;
                titulo.textContent = "¿ELIMINAR A " + nombrePj + "?";
                mensaje.innerHTML = "Se borrara su ficha, su imagen y su inventario. <b>Esta accion no se puede deshacer</b>";
                backdrop.hidden = false;
                document.body.classList.add("pj-modal-abierto");
                if (btnCancelar && typeof btnCancelar.focus === "function") {
                    btnCancelar.focus();
                }
            }
        };

        return refsModal;

        refsModal = {
            abrir: function (datosPersonaje, eraEdicion) {
                personajePendienteGuardar = {
                    datos: datosPersonaje,
                    eraEdicion: eraEdicion
                };
                var nombrePj = (datosPersonaje && datosPersonaje.name) ? datosPersonaje.name : "este personaje";
                titulo.textContent = "¿GUARDAR A " + nombrePj + "?";
                backdrop.hidden = false;
                document.body.classList.add("pj-modal-abierto");
                btnCancelar.focus();
            }
        };

        return refsModalGuardar;
    }

    function crearTarjetaPersonaje(personaje) {
        var article = document.createElement("article");
        article.className = "pj-card";
        article.dataset.id = personaje.id_character;

        var cab = document.createElement("div");
        cab.className = "pj-card__cab";

        var avatarWrap = document.createElement("div");
        avatarWrap.className = "pj-card__avatar-wrap";

        var img = document.createElement("img");
        img.className = "pj-card__avatar";
        img.src = resolverRutaImagen(personaje.image);
        img.alt = "Retrato de " + (personaje.name || "personaje");
        img.loading = "lazy";
        img.addEventListener("error", function () {
            if (img.dataset.fallback) {
                return;
            }
            img.dataset.fallback = "1";
            img.src = IMAGEN_POR_DEFECTO;
        });
        avatarWrap.appendChild(img);

        var identidad = document.createElement("div");
        identidad.className = "pj-card__identidad";

        var nombre = document.createElement("h2");
        nombre.className = "pj-card__nombre";
        nombre.textContent = personaje.name || "Sin nombre";

        var subtitulo = document.createElement("p");
        subtitulo.className = "pj-card__subtitulo";
        var nivel = personaje.level || 1;
        var raza = personaje.race || "Raza";
        var clase = personaje.class || "Clase";
        subtitulo.textContent = "NV " + nivel + " · " + raza + " · " + clase;

        identidad.appendChild(nombre);
        identidad.appendChild(subtitulo);

        cab.appendChild(avatarWrap);
        cab.appendChild(identidad);

        var cuerpo = document.createElement("div");
        cuerpo.className = "pj-card__cuerpo";

        var etiqueta = document.createElement("span");
        etiqueta.className = "pj-card__etiqueta";
        etiqueta.textContent = "Campaña";

        var infoCampana = obtenerCampana(personaje);
        var campana = document.createElement("p");
        campana.className = "pj-card__campana" + (infoCampana.esSinCampana ? " pj-card__campana--vacia" : "");
        campana.textContent = infoCampana.titulo;

        cuerpo.appendChild(etiqueta);
        cuerpo.appendChild(campana);

        var acciones = document.createElement("div");
        acciones.className = "pj-card__acciones";

        var btnVer = document.createElement("button");
        btnVer.type = "button";
        btnVer.className = "pj-accion";
        btnVer.textContent = "Ver";
        btnVer.addEventListener("click", function () {
            accionVer(personaje);
        });

        var btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "pj-accion";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", function () {
            accionEditar(personaje);
        });

        var btnPdf = document.createElement("button");
        btnPdf.type = "button";
        btnPdf.className = "pj-accion";
        btnPdf.textContent = "PDF";
        btnPdf.addEventListener("click", function () {
            accionPdf(personaje);
        });

        var btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.className = "pj-accion pj-accion--eliminar";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.addEventListener("click", function () {
            accionEliminar(personaje, btnEliminar);
        });

        acciones.appendChild(btnVer);
        acciones.appendChild(btnEditar);
        acciones.appendChild(btnPdf);
        acciones.appendChild(btnEliminar);

        article.appendChild(cab);
        article.appendChild(cuerpo);
        article.appendChild(acciones);

        return article;
    }

    function crearTarjetaCrear() {
        var enlace = document.createElement("a");
        enlace.className = "pj-card--crear";
        enlace.href = "personaje-form.html";

        var signo = document.createElement("span");
        signo.className = "pj-card__mas";
        signo.setAttribute("aria-hidden", "true");
        signo.textContent = "+";

        var texto = document.createElement("span");
        texto.className = "pj-card__crear-texto";
        texto.textContent = "Crear personaje";

        enlace.appendChild(signo);
        enlace.appendChild(texto);

        return enlace;
    }

    function renderizarListado() {
        contenedorGrid.innerHTML = "";

        var i = 0;
        for (i = 0; i < personajesActuales.length; i++) {
            contenedorGrid.appendChild(crearTarjetaPersonaje(personajesActuales[i]));
        }

        if (personajesActuales.length > 0) {
            contenedorGrid.appendChild(crearTarjetaCrear());
        }

        actualizarVistaVacia();
    }

    function accionVer(personaje) {
        if (typeof showJSON === "function") {
            showJSON(personaje);
            return;
        }
        alert(
            personaje.name + " (Nv " + personaje.level + " · " + personaje.race + " · " + personaje.class + ")\n" +
            "PV: " + personaje.hp_current + "/" + personaje.hp_max + " · Resistencia: " + personaje.resistance
        );
    }

    function accionEditar(personaje) {
        window.location.href = "personaje-form.html?id=" + encodeURIComponent(personaje.id_character);
    }

    function accionPdf(personaje) {
        window.location.href = "construccion.html?seccion=" +
            encodeURIComponent("Exportar PDF (" + personaje.name + ")");
    }

    function eliminarPersonajeDefinitivamente(personaje) {
        personajesActuales = personajesActuales.filter(function (item) {
            return item.id_character !== personaje.id_character;
        });

        try {
            var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
            if (guardadaRaw) {
                var listaGuardada = JSON.parse(guardadaRaw);
                if (Array.isArray(listaGuardada)) {
                    var filtrada = listaGuardada.filter(function (item) {
                        return item.id_character !== personaje.id_character;
                    });
                    sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(filtrada));
                }
            }
        } catch (e) {
            // Ignorar error de storage
        }

        renderizarListado();
        mostrarAviso("Se ha eliminado a \"" + personaje.name + "\" de la vista actual.");
    }

    function accionEliminar(personaje, disparador) {
        var modal = construirModalConfirmacion();
        modal.abrir(personaje, disparador);
    }

    function aplicarLista(lista) {
        var arraySeguro = Array.isArray(lista) ? lista : [];
        if (usuarioActual && usuarioActual.id !== undefined) {
            var propios = arraySeguro.filter(function (pj) {
                return pj.user_id === usuarioActual.id;
            });
            personajesActuales = propios.length > 0 ? propios : arraySeguro;
        } else {
            personajesActuales = arraySeguro;
        }
        renderizarListado();
    }

    function cargarMockPersonajes(forzarDesdeArchivo) {
        mostrarAviso("");

        if (!forzarDesdeArchivo) {
            var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
            if (guardadaRaw) {
                try {
                    var listaGuardada = JSON.parse(guardadaRaw);
                    if (Array.isArray(listaGuardada)) {
                        aplicarLista(listaGuardada);
                        return Promise.resolve();
                    }
                } catch (e) {
                    // Continuar al fetch
                }
            }
        } else {
            sessionStorage.removeItem(CLAVE_STORAGE_PERSONAJES);
        }

        return fetch(RUTA_MOCK_PERSONAJES)
            .then(function (respuesta) {
                if (!respuesta.ok) {
                    return Promise.reject(new Error("No se pudo cargar characters.json"));
                }
                return respuesta.text();
            })
            .then(function (textoJson) {
                var datos = JSON.parse(textoJson);
                var lista = Array.isArray(datos) ? datos : [];
                sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(lista));
                aplicarLista(lista);
            })
            .catch(function (error) {
                console.error("Error al cargar personajes mock:", error);
                personajesActuales = [];
                renderizarListado();
                mostrarAviso("No se han podido cargar los personajes desde el mock.");
            });
    }

    if (botonRecargar) {
        botonRecargar.addEventListener("click", function () {
            cargarMockPersonajes(true);
        });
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