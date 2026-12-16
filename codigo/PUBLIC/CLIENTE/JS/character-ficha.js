// ============================================================================
// personaje-ficha.js - Ficha detallada del personaje (07 · Ficha del personaje)
// Lee ?id=... desde sessionStorage (o MOCK/characters.json), pinta stats,
// vida/resistencia, habilidades e inventario, y conecta acciones.
// ============================================================================

(function () {
    var RUTA_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    var CLAVE_STORAGE_PERSONAJES = "rpg_personajes_sesion_v1";
    var IMAGEN_POR_DEFECTO = "../IMG/characters/default.png";
    var PAGINA_LISTADO = "personajes.html";

    var CARACTERISTICAS = [
        { clave: "strength",     etiqueta: "FUERZA" },
        { clave: "dexterity",    etiqueta: "DESTREZA" },
        { clave: "constitution", etiqueta: "CONSTITUCIÓN" },
        { clave: "intelligence", etiqueta: "INTELIGENCIA" },
        { clave: "wisdom",       etiqueta: "SABIDURÍA" },
        { clave: "charisma",     etiqueta: "CARISMA" }
    ];

    var cajaAviso = document.getElementById("ficha-aviso");
    var imgRetrato = document.getElementById("ficha-retrato");
    var elNombre = document.getElementById("ficha-nombre");
    var elSubtitulo = document.getElementById("ficha-subtitulo");
    var elMeta = document.getElementById("ficha-meta");

    var btnModoPartida = document.getElementById("btn-modo-partida");
    var btnEditar = document.getElementById("btn-editar-ficha");
    var btnPdf = document.getElementById("btn-pdf-ficha");
    var btnEliminar = document.getElementById("btn-eliminar-ficha");

    var gridStats = document.getElementById("ficha-caracteristicas");
    var elVidaActual = document.getElementById("ficha-vida-actual");
    var elVidaMax = document.getElementById("ficha-vida-max");
    var elResActual = document.getElementById("ficha-resistencia-actual");
    var elResMax = document.getElementById("ficha-resistencia-max");

    var listaHabilidades = document.getElementById("ficha-habilidades");
    var tablaInventario = document.getElementById("ficha-inventario");

    var personajeActual = null;
    var usuarioActual = null;
    var refsModalEliminar = null;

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

    function calcularModificador(valor) {
        var num = Number(valor);
        if (Number.isNaN(num)) {
            return "+0";
        }
        var mod = Math.floor((num - 10) / 2);
        return (mod >= 0 ? "+" : "") + mod;
    }

    function formatearBonificador(valor) {
        if (typeof valor === "string" && (valor.indexOf("+") === 0 || valor.indexOf("-") === 0)) {
            return valor;
        }
        var num = Number(valor);
        if (!Number.isNaN(num) && valor !== "" && valor !== null && valor !== undefined) {
            return (num >= 0 ? "+" : "") + num;
        }
        return "+0";
    }

    function construirModalEliminar() {
        if (refsModalEliminar) {
            return refsModalEliminar;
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
        titulo.textContent = "¿ELIMINAR PERSONAJE?";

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
        mensaje.innerHTML = "Se borrara su ficha, su imagen y su inventario. <b>Esta accion no se puede deshacer</b>";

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
        btnConfirmar.textContent = "CONFIRMAR";

        pie.appendChild(btnCancelar);
        pie.appendChild(btnConfirmar);

        dialog.appendChild(cabecera);
        dialog.appendChild(cuerpo);
        dialog.appendChild(pie);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        function cerrar() {
            backdrop.hidden = true;
            document.body.classList.remove("pj-modal-abierto");
            if (btnEliminar && typeof btnEliminar.focus === "function") {
                btnEliminar.focus();
            }
        }

        function confirmar() {
            if (!personajeActual) {
                cerrar();
                return;
            }
            var idBorrar = personajeActual.id_character;
            cerrar();

            if (typeof showJSON === "function") {
                showJSON({ id: idBorrar });
            }

            try {
                var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
                if (guardadaRaw) {
                    var lista = JSON.parse(guardadaRaw);
                    if (Array.isArray(lista)) {
                        var filtrada = lista.filter(function (item) {
                            return Number(item.id_character) !== Number(idBorrar);
                        });
                        sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(filtrada));
                    }
                }
            } catch (e) {
                // Ignorar error de storage
            }

            window.location.href = PAGINA_LISTADO;
        }

        btnCerrar.addEventListener("click", cerrar);
        btnCancelar.addEventListener("click", cerrar);
        btnConfirmar.addEventListener("click", confirmar);

        backdrop.addEventListener("click", function (evento) {
            if (evento.target === backdrop) {
                cerrar();
            }
        });

        document.addEventListener("keydown", function (evento) {
            if (!backdrop.hidden && evento.key === "Escape") {
                cerrar();
            }
        });

        refsModalEliminar = {
            abrir: function (pj) {
                var nombrePj = (pj && pj.name) ? pj.name : "este personaje";
                titulo.textContent = "¿ELIMINAR A " + nombrePj + "?";
                backdrop.hidden = false;
                document.body.classList.add("pj-modal-abierto");
                btnCancelar.focus();
            }
        };

        return refsModalEliminar;
    }

    function pintarCaracteristicas(pj) {
        gridStats.innerHTML = "";
        var stats = (pj && pj.stats) ? pj.stats : {};

        CARACTERISTICAS.forEach(function (def) {
            var valorBase = stats[def.clave] !== undefined ? Number(stats[def.clave]) : 10;
            var modTexto = calcularModificador(valorBase);

            var carta = document.createElement("div");
            carta.className = "ficha-stat-carta";

            var tit = document.createElement("h2");
            tit.className = "ficha-stat-tit";
            tit.textContent = def.etiqueta;

            var mod = document.createElement("div");
            mod.className = "ficha-stat-mod";
            mod.textContent = modTexto;

            var base = document.createElement("span");
            base.className = "ficha-stat-base";
            base.textContent = String(valorBase);

            carta.appendChild(tit);
            carta.appendChild(mod);
            carta.appendChild(base);
            gridStats.appendChild(carta);
        });
    }

    function pintarHabilidades(pj) {
        listaHabilidades.innerHTML = "";
        var skills = (pj && Array.isArray(pj.skills)) ? pj.skills : [];

        if (skills.length === 0) {
            var vacio = document.createElement("li");
            vacio.className = "ficha-vacio-item";
            vacio.textContent = "Sin habilidades registradas.";
            listaHabilidades.appendChild(vacio);
            return;
        }

        skills.forEach(function (sk) {
            var li = document.createElement("li");
            li.className = "ficha-habilidad-item";

            var nombre = document.createElement("span");
            nombre.textContent = sk.name || "Habilidad";

            var badge = document.createElement("span");
            badge.className = "ficha-habilidad-badge";
            var valBon = sk.bonus !== undefined ? sk.bonus : sk.quantity;
            badge.textContent = formatearBonificador(valBon);

            li.appendChild(nombre);
            li.appendChild(badge);
            listaHabilidades.appendChild(li);
        });
    }

    function pintarInventario(pj) {
        tablaInventario.innerHTML = "";
        var items = (pj && Array.isArray(pj.inventory)) ? pj.inventory : [];

        if (items.length === 0) {
            var trVacio = document.createElement("tr");
            var tdVacio = document.createElement("td");
            tdVacio.colSpan = 2;
            tdVacio.className = "ficha-vacio-item";
            tdVacio.textContent = "El inventario está vacío.";
            trVacio.appendChild(tdVacio);
            tablaInventario.appendChild(trVacio);
            return;
        }

        items.forEach(function (it) {
            var tr = document.createElement("tr");

            var tdNombre = document.createElement("td");
            tdNombre.textContent = it.name || "Objeto";

            var tdCant = document.createElement("td");
            tdCant.className = "col-cant";
            tdCant.textContent = String(it.quantity !== undefined ? it.quantity : 1);

            tr.appendChild(tdNombre);
            tr.appendChild(tdCant);
            tablaInventario.appendChild(tr);
        });
    }

    function renderizarFicha(pj) {
        personajeActual = pj;
        mostrarAviso("");

        var nombre = pj.name || "Sin nombre";
        var raza = pj.race || "Raza";
        var clase = pj.class || "Clase";
        var nivel = pj.level || 1;
        var campana = (pj.campaign && pj.campaign.title) ? pj.campaign.title : "Sin campaña";
        var jugador = pj.player_name || (usuarioActual && usuarioActual.name) || "Jugador";

        document.title = nombre + " - Ficha del personaje - D&D Web";
        elNombre.textContent = nombre.toUpperCase();
        elSubtitulo.textContent = raza.toUpperCase() + " · " + clase.toUpperCase() + " · NIVEL " + nivel;
        elMeta.textContent = "Campaña: " + campana + " · Jugador: " + jugador;

        IMAGEN_POR_DEFECTO = "../IMG/personaje.png"

        imgRetrato.src = resolverRutaImagen(pj.image);
        imgRetrato.alt = "Retrato de " + nombre;
        imgRetrato.addEventListener("error", function () {
            if (imgRetrato.dataset.fallback) {
                return;
            }
            imgRetrato.dataset.fallback = "1";
            imgRetrato.src = IMAGEN_POR_DEFECTO;
        });

        var vidaMax = pj.hp_max !== undefined ? pj.hp_max : 0;
        var vidaActual = pj.hp_current !== undefined ? pj.hp_current : vidaMax;
        var resMax = pj.resistance_max !== undefined ? pj.resistance_max : (pj.resistance !== undefined ? pj.resistance : 0);
        var resActual = pj.resistance_current !== undefined ? pj.resistance_current : resMax;

        elVidaActual.textContent = String(vidaActual);
        elVidaMax.textContent = String(vidaMax);
        elResActual.textContent = String(resActual);
        elResMax.textContent = String(resMax);

        if (pj.id_character !== undefined && pj.id_character !== null) {
            btnModoPartida.href = "partida.html?id=" + encodeURIComponent(pj.id_character);
            btnEditar.href = "personaje-form.html?id=" + encodeURIComponent(pj.id_character);
            btnPdf.href = "construccion.html?seccion=" + encodeURIComponent("Exportar PDF (" + nombre + ")");
        }

        pintarCaracteristicas(pj);
        pintarHabilidades(pj);
        pintarInventario(pj);
    }

    function obtenerIdDesdeUrl() {
        var params = new URLSearchParams(window.location.search);
        var id = params.get("id");
        return id ? Number(id) : null;
    }

    function buscarEnLista(lista, idBuscado) {
        if (!Array.isArray(lista) || lista.length === 0) {
            return null;
        }
        if (idBuscado !== null && !Number.isNaN(idBuscado)) {
            var encontrado = lista.find(function (item) {
                return Number(item.id_character) === idBuscado;
            });
            return encontrado || null;
        }
        return lista[0];
    }

    function cargarPersonaje() {
        var idBuscado = obtenerIdDesdeUrl();

        var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
        if (guardadaRaw) {
            try {
                var listaGuardada = JSON.parse(guardadaRaw);
                var pjSesion = buscarEnLista(listaGuardada, idBuscado);
                if (pjSesion) {
                    renderizarFicha(pjSesion);
                    return;
                }
            } catch (e) {
                // Continuar al fetch del mock
            }
        }

        fetch(RUTA_MOCK_PERSONAJES)
            .then(function (resp) {
                if (!resp.ok) {
                    throw new Error("No se pudo cargar characters.json");
                }
                return resp.json();
            })
            .then(function (lista) {
                var pjMock = buscarEnLista(lista, idBuscado);
                if (pjMock) {
                    renderizarFicha(pjMock);
                } else {
                    mostrarAviso("No se ha encontrado el personaje solicitado.");
                }
            })
            .catch(function () {
                mostrarAviso("No se pudieron cargar los datos del personaje.");
            });
    }

    if (btnEliminar) {
        btnEliminar.addEventListener("click", function () {
            if (!personajeActual) {
                return;
            }
            construirModalEliminar().abrir(personajeActual);
        });
    }

    if (window.sesionLista && typeof window.sesionLista.then === "function") {
        window.sesionLista.then(function (user) {
            usuarioActual = user;
            cargarPersonaje();
        });
    } else {
        cargarPersonaje();
    }
})();