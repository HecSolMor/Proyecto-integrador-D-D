(function () {
    var USAR_MOCK_ME = true;

    var PAGINA_LOGIN = "login.html";
    var PAGINA_PANEL = "panel.html";
    var PAGINA_OBRAS = "construccion.html";

    var NOMBRE_ROL = { dm: "Dungeon Master", player: "Jugador" };

    var MENUS = {
        dm: [
            { texto: "Panel",      archivo: "panel.html",      listo: true  },
            { texto: "Campañas",   archivo: "campanas.html",   listo: false },
            { texto: "PNJ",        archivo: "pnj.html",        listo: false },
            { texto: "Calendario", archivo: "calendario.html", listo: false },
            { texto: "Avisos",     archivo: "avisos.html",     listo: false }
        ],
        player: [
            { texto: "Panel",            archivo: "panel.html",      listo: true  },
            { texto: "Mis personajes",   archivo: "personajes.html", listo: true  },
            { texto: "Mis campañas",     archivo: "campanas.html",   listo: true  },
            { texto: "Calendario",       archivo: "calendario.html", listo: false },
            { texto: "Buscar partidas",  archivo: "partidas.html",   listo: false },
            { texto: "Aprender a jugar", archivo: "guia.html",       listo: false }
        ]
    };

    var resolverSesion;
    window.sesionLista = new Promise(function (resolver) {
        resolverSesion = resolver;
    });

    document.body.classList.add("sesion-pendiente");

    function irA(pagina) {
        window.location.replace(pagina);
    }

    function usuarioRespaldo() {
        return {
            id: 2,
            name: "Javier",
            role: "player"
        };
    }

    function pedirUsuario() {
        var peticionUsuario = (typeof obtenerUsuarioActual === "function")
            ? obtenerUsuarioActual()
            : Promise.reject({ sinConexion: true });

        return peticionUsuario.then(
            function (respuesta) {
                if (respuesta && respuesta.user) {
                    return { user: respuesta.user, mock: false };
                }
                return Promise.reject({ sinSesion: true });
            },
            function (error) {
                if (error && error.error) {
                    return Promise.reject({ sinSesion: true });
                }

                if (!USAR_MOCK_ME) {
                    return Promise.reject({ sinSesion: true });
                }

                var rutaMock = (typeof MOCK_BASE === "string" && MOCK_BASE)
                    ? MOCK_BASE + "/me.json"
                    : "../../../MOCK/me.json";

                return fetch(rutaMock)
                    .then(function (r) {
                        if (!r.ok) {
                            throw new Error("No se pudo cargar me.json");
                        }
                        return r.json();
                    })
                    .then(function (cuerpo) {
                        console.warn("cabecera.js: me.php no responde, usando MOCK/me.json");
                        return { user: cuerpo.user || usuarioRespaldo(), mock: true };
                    })
                    .catch(function () {
                        console.warn("cabecera.js: usando usuario de respaldo en local.");
                        return { user: usuarioRespaldo(), mock: true };
                    });
            }
        );
    }

    function crear(etiqueta, clase, texto) {
        var el = document.createElement(etiqueta);
        if (clase) { el.className = clase; }
        if (texto !== undefined) { el.textContent = texto; }
        return el;
    }

    function enlaceDe(opcion) {
        if (opcion.listo) { return opcion.archivo; }
        return PAGINA_OBRAS + "?seccion=" + encodeURIComponent(opcion.texto);
    }

    function esPaginaActual(opcion) {
        var actual = window.location.pathname.split("/").pop();
        if (actual === opcion.archivo) { return true; }
        if (actual === PAGINA_OBRAS) {
            var seccion = new URLSearchParams(window.location.search).get("seccion");
            return seccion === opcion.texto;
        }
        return false;
    }

    // Número de la campana: invitaciones pendientes del jugador (las mismas que
    // muestra Avisos). Sin pendientes no se pinta. El DM no tiene avisos hasta el Sprint 2.
    function pintarNumeroAvisos(user) {
        var campana = document.querySelector(".cab__notif");
        if (!campana || user.role !== "player") { return; }

        leerMock("invitations").then(function (invitaciones) {
            var pendientes = invitaciones.filter(function (inv) {
                return inv.user_id === user.id && inv.status === "pending";
            }).length;
            var numero = campana.querySelector(".cab__badge");

            campana.setAttribute("aria-label", pendientes > 0 ? "Avisos: " + pendientes + (pendientes === 1 ? " pendiente" : " pendientes") : "Avisos");
            if (pendientes === 0) {
                if (numero) { numero.remove(); }
                return;
            }
            if (!numero) {
                numero = crear("span", "cab__badge");
                numero.setAttribute("aria-hidden", "true");
                campana.appendChild(numero);
            }
            numero.textContent = pendientes;
        });
    }

    function montarCabecera(user, esMock) {
        var cab = crear("header", "cab");
        var interior = crear("div", "cab__inner");

        var logo = crear("a", "brand");
        logo.href = PAGINA_PANEL;
        logo.innerHTML = '<img src="../IMG/favicon.png" width="32px" height="32px"><span>D&amp;D WEB</span>';

        var burger = crear("button", "cab__burger", "☰");
        burger.type = "button";
        burger.setAttribute("aria-label", "Abrir menú");
        burger.setAttribute("aria-expanded", "false");
        burger.setAttribute("aria-controls", "cab-menu");

        var menu = crear("div", "cab__menu");
        menu.id = "cab-menu";

        var nav = crear("nav", "cab__links");
        nav.setAttribute("aria-label", "Principal");
        var listaMenu = MENUS[user.role] || MENUS.player;
        listaMenu.forEach(function (opcion) {
            var a = crear("a", "", opcion.texto);
            a.href = enlaceDe(opcion);
            if (esPaginaActual(opcion)) { a.setAttribute("aria-current", "page"); }
            nav.appendChild(a);
        });

        var usuario = crear("div", "cab__usuario");

        // Campana: lleva a Avisos (el jugador ya la tiene; la del DM está en obras)
        var notifBtn = crear("a", "cab__notif");
        notifBtn.href = user.role === "player"
            ? "avisos.html"
            : enlaceDe({ texto: "Avisos", archivo: "avisos.html", listo: false });
        notifBtn.setAttribute("aria-label", "Avisos");
        notifBtn.innerHTML =
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
            '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>' +
            '<path d="M10 21h4"/>' +
            '</svg>';

        var perfilWrap = crear("div", "cab__perfil");
        var avatar = crear("span", "cab__avatar");
        avatar.setAttribute("aria-hidden", "true");
        var quien = crear("span", "cab__quien");
        quien.appendChild(crear("span", "cab__nombre-usuario", (user && user.name ? user.name : "Javier")));
        quien.appendChild(crear("span", "cab__rol", NOMBRE_ROL[user.role]));

        perfilWrap.appendChild(avatar);
        perfilWrap.appendChild(quien);

        // Una misma cuenta puede jugar o dirigir: el botón (bajo el nombre, para no ensanchar
        // la cabecera) pasa al otro modo y vuelve al panel, porque cada modo tiene sus páginas.
        // Sin servidor (me.json) no se muestra.
        var otroRol = user.role === "dm" ? "player" : "dm";
        var textoModo = otroRol === "dm" ? "Modo DM" : "Modo jugador";
        var modo = crear("button", "cab__modo", textoModo);
        modo.type = "button";
        modo.setAttribute("aria-label", "Cambiar a " + textoModo.toLowerCase());
        modo.addEventListener("click", function () {
            modo.disabled = true;
            cambiarRol(otroRol).then(
                function () { irA(PAGINA_PANEL); },
                function () {
                    modo.disabled = false;
                    alert("No se pudo cambiar de modo. Inténtalo de nuevo.");
                }
            );
        });

        var salir = crear("button", "btn btn--ghost btn--sm", "Salir");
        salir.type = "button";
        salir.addEventListener("click", function () {
            salir.disabled = true;
            if (typeof logoutUsuario === "function") {
                logoutUsuario().then(
                    function () { irA(PAGINA_LOGIN); },
                    function () { irA(PAGINA_LOGIN); }
                );
            } else {
                irA(PAGINA_LOGIN);
            }
        });

        usuario.appendChild(notifBtn);
        if (!esMock) { quien.appendChild(modo); }
        usuario.appendChild(perfilWrap);
        usuario.appendChild(salir);
        menu.appendChild(nav);
        menu.appendChild(usuario);

        interior.appendChild(logo);
        interior.appendChild(burger);
        interior.appendChild(menu);
        cab.appendChild(interior);
        document.body.insertBefore(cab, document.body.firstChild);

        function abrir(abierto) {
            cab.classList.toggle("cab--abierto", abierto);
            burger.setAttribute("aria-expanded", String(abierto));
            burger.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
            burger.textContent = abierto ? "✕" : "☰";
        }
        burger.addEventListener("click", function () {
            abrir(!cab.classList.contains("cab--abierto"));
        });
        nav.addEventListener("click", function (evento) {
            if (evento.target.closest("a")) { abrir(false); }
        });
        document.addEventListener("keydown", function (evento) {
            if (evento.key === "Escape" && cab.classList.contains("cab--abierto")) {
                abrir(false);
                burger.focus();
            }
        });
    }

    pedirUsuario().then(
        function (resultado) {
            var user = resultado.user;

            if (!user || !MENUS[user.role]) {
                irA(PAGINA_LOGIN);
                return;
            }

            var exigidos = (document.body.dataset.role || "").split(/\s+/).filter(Boolean);
            if (exigidos.length > 0 && exigidos.indexOf(user.role) === -1) {
                irA(PAGINA_PANEL);
                return;
            }

            montarCabecera(user, resultado.mock);
            pintarNumeroAvisos(user);
            // Avisos y Mis campañas la llaman al aceptar o rechazar una invitación
            window.actualizarAvisos = function () { pintarNumeroAvisos(user); };
            document.body.classList.remove("sesion-pendiente");
            resolverSesion(user);
        },
        function () {
            irA(PAGINA_LOGIN);
        }
    );
})();