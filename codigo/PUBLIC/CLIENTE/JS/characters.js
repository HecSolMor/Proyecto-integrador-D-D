// ============================================================================
// characters.js - Listado de personajes del jugador (Wireframe 06 / Frente C)
// Lee el mock JSON, crea las tarjetas por DOM, gestiona estado vacío V2
// y conecta las acciones Ver, Editar, PDF y Eliminar.
// ============================================================================

(function () {
    var RUTA_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    var IMAGEN_POR_DEFECTO = "../IMG/characters/default.png";

    var contenedorGrid = document.getElementById("listado-personajes");
    var seccionVacio = document.getElementById("estado-vacio");
    var contadorTexto = document.getElementById("contador-personajes");
    var cajaAviso = document.getElementById("personajes-aviso");
    var botonRecargar = document.getElementById("btn-recargar-mock");

    var personajesActuales = [];
    var usuarioActual = null;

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
        contenedorGrid.hidden = !tienePersonajes;
        seccionVacio.hidden = tienePersonajes;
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

    function crearTarjetaPersonaje(personaje) {
        var article = document.createElement("article");
        article.className = "pj-card";
        article.dataset.id = personaje.id_character;

        // Cabecera oscura: avatar + nombre + NV · RAZA · CLASE
        var cab = document.createElement("div");
        cab.className = "pj-card__cab";

        var avatarWrap = document.createElement("div");
        avatarWrap.className = "pj-card__avatar-wrap";

        var img = document.createElement("img");
        img.className = "pj-card__avatar";
        img.src = personaje.image || IMAGEN_POR_DEFECTO;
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

        // Cuerpo de campaña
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

        // Fila inferior: VER / EDITAR / PDF / ELIMINAR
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
            accionEliminar(personaje);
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
        enlace.href = "construccion.html?seccion=" + encodeURIComponent("Crear personaje");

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

        // Cuadrado grande "+ CREAR PERSONAJE" siempre al final del grid
        contenedorGrid.appendChild(crearTarjetaCrear());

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
        window.location.href = "construccion.html?seccion=" +
            encodeURIComponent("Editar personaje (" + personaje.name + ")");
    }

    function accionPdf(personaje) {
        window.location.href = "construccion.html?seccion=" +
            encodeURIComponent("Exportar PDF (" + personaje.name + ")");
    }

    function accionEliminar(personaje) {
        var ok = confirm("¿Seguro que quieres eliminar a \"" + personaje.name + "\"?");
        if (!ok) {
            return;
        }

        personajesActuales = personajesActuales.filter(function (item) {
            return item.id_character !== personaje.id_character;
        });

        renderizarListado();
        mostrarAviso("Se ha eliminado a \"" + personaje.name + "\" de la vista actual.");
    }

    function cargarMockPersonajes() {
        mostrarAviso("");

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

                if (usuarioActual && usuarioActual.id !== undefined) {
                    var propios = lista.filter(function (pj) {
                        return pj.user_id === usuarioActual.id;
                    });
                    personajesActuales = propios.length > 0 ? propios : lista;
                } else {
                    personajesActuales = lista;
                }

                renderizarListado();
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
            cargarMockPersonajes();
        });
    }

    if (window.sesionLista && typeof window.sesionLista.then === "function") {
        window.sesionLista.then(function (user) {
            usuarioActual = user;
            cargarMockPersonajes();
        });
    } else {
        cargarMockPersonajes();
    }
})();