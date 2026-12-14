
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
            { texto: "Panel",           archivo: "panel.html",      listo: true  },
            { texto: "Mis personajes",  archivo: "personajes.html", listo: false },
            { texto: "Calendario",      archivo: "calendario.html", listo: false },
            { texto: "Avisos",          archivo: "avisos.html",     listo: false }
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

    function pedirUsuario() {
        return obtenerUsuarioActual().then(
            function (respuesta) {
                return { user: respuesta.user, mock: false };
            },
            function (error) {
                
                if (error && error.error) {
                    return Promise.reject({ sinSesion: true });
                }
                
                if (!USAR_MOCK_ME) {
                    return Promise.reject({ sinSesion: true });
                }
                return fetch(MOCK_BASE + "/me.json")
                    .then(function (r) { return r.json(); })
                    .then(function (cuerpo) {
                        console.warn("cabecera.js: me.php no responde, usando MOCK/me.json");
                        return { user: cuerpo.user, mock: true };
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

    function montarCabecera(user, esMock) {
        var cab = crear("header", "cab");
        var interior = crear("div", "cab__inner");

       
        var logo = crear("a", "brand");
        logo.href = PAGINA_PANEL;
        logo.innerHTML =
            '<svg class="brand__icon" viewBox="0 0 32 32" aria-hidden="true">' +
            '<path d="M16 3 5 7v8c0 7 4.6 12 11 14 6.4-2 11-7 11-14V7L16 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
            '<path d="M16 9v13M11 14h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
            '</svg><span>D&D WEB</span>';

        
        var burger = crear("button", "cab__burger", "☰");
        burger.type = "button";
        burger.setAttribute("aria-label", "Abrir menú");
        burger.setAttribute("aria-expanded", "false");
        burger.setAttribute("aria-controls", "cab-menu");

        
        var menu = crear("div", "cab__menu");
        menu.id = "cab-menu";

        var nav = crear("nav", "cab__links");
        nav.setAttribute("aria-label", "Principal");
        MENUS[user.role].forEach(function (opcion) {
            var a = crear("a", "", opcion.texto);
            a.href = enlaceDe(opcion);
            if (esPaginaActual(opcion)) { a.setAttribute("aria-current", "page"); }
            nav.appendChild(a);
        });

        var usuario = crear("div", "cab__usuario");
        var quien = crear("span", "cab__quien");
        quien.appendChild(crear("strong", "", user.name));
        quien.appendChild(crear("small", "", NOMBRE_ROL[user.role] + (esMock ? " · MOCK" : "")));

        var salir = crear("button", "btn btn--ghost btn--sm", "Cerrar sesión");
        salir.type = "button";
        salir.addEventListener("click", function () {
            salir.disabled = true;
            logoutUsuario().then(
                function () { irA(PAGINA_LOGIN); },
                function () { irA(PAGINA_LOGIN); }
            );
        });

        usuario.appendChild(quien);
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
            document.body.classList.remove("sesion-pendiente");
            resolverSesion(user);
        },
        function () {
            irA(PAGINA_LOGIN);
        }
    );
})();
