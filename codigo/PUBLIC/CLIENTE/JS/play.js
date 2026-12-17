// ============================================================================
// play.js - Modo partida (wireframe 09): partida.html?id=S
// Hoja del personaje con los campos que cambian en la mesa (vida, resistencia
// y modificadores) y un documento de texto que será el resumen de la partida.
// - Guardar partida: valida, muestra el JSON y la partida pasa a "jugada".
// - Salir sin guardar: pide confirmación y vuelve a la partida.
// ============================================================================

(function () {
    var CARACTERISTICAS = [
        ["strength", "Fue"], ["dexterity", "Des"], ["constitution", "Con"],
        ["intelligence", "Int"], ["wisdom", "Sab"], ["charisma", "Car"]
    ];
    var NOMBRE_STAT = {
        strength: "Fuerza", dexterity: "Destreza", constitution: "Constitución",
        intelligence: "Inteligencia", wisdom: "Sabiduría", charisma: "Carisma",
        hp_max: "Vida máxima", resistance: "Resistencia"
    };

    var form = document.getElementById("form-partida");
    var estado = document.getElementById("estado-guardado");
    var listaMods = document.getElementById("lista-modificadores");

    var id = idDeLaUrl();
    var datos = null;          // { sessions, campaigns, characters }
    var partida = null;
    var personaje = null;
    var modificadores = [];    // copia: solo se guarda al pulsar "Guardar partida"
    var urlVolver = "campanas.html";

    window.sesionLista.then(function (usuario) {
        return leerMocks(["sessions", "campaigns", "characters"]).then(function (respuesta) {
            datos = respuesta;
            partida = datos.sessions.find(function (s) { return s.id_session === id; });
            var campana = partida && datos.campaigns.find(function (c) {
                return c.id_campaign === partida.campaign_id;
            });
            personaje = campana ? miPersonajeEn(datos.characters, usuario.id, campana.id_campaign) : null;

            if (!partida || !personaje) {
                mostrarNoEncontrado(document.getElementById("contenido"),
                    "No puedes jugar esta partida: no es de tus campañas o no tienes personaje en ella.",
                    "campanas.html", "Volver a mis campañas");
                return;
            }

            urlVolver = "info-partida.html?id=" + partida.id_session;
            if (partida.status !== "planned") {
                mostrarNoEncontrado(document.getElementById("contenido"),
                    "Esta partida ya se ha jugado.", urlVolver, "Ver la partida");
                return;
            }

            pintar(campana);
        });
    });

    function pintar(campana) {
        var fecha = formatearFecha(partida.session_date);
        document.title = "Modo partida · " + personaje.name + " - D&D WEB";
        document.getElementById("partida-titulo").textContent = "Modo partida · " + personaje.name;
        document.getElementById("partida-contexto").textContent =
            campana.title + " · Sesión " + partida.session_number + " · " + partida.title + " · " + fecha.fecha;

        form.elements.hp_current.value = personaje.hp_current;
        form.elements.hp_current.max = personaje.hp_max;
        form.elements.hp_max.value = personaje.hp_max;
        document.getElementById("hp_max_texto").textContent = personaje.hp_max;
        form.elements.resistance.value = personaje.resistance;

        var stats = document.getElementById("partida-stats");
        CARACTERISTICAS.forEach(function (c) {
            var caja = crearEl("div", "stat");
            caja.append(
                crearEl("span", "stat__nombre", c[1]),
                crearEl("span", "stat__mod", textoModificador(personaje[c[0]])),
                crearEl("span", "stat__valor", personaje[c[0]])
            );
            stats.appendChild(caja);
        });

        modificadores = (personaje.modifiers || []).map(function (m) { return Object.assign({}, m); });
        pintarModificadores();
        actualizarBarra();
    }

    function actualizarBarra() {
        var barra = document.getElementById("barra-vida");
        barra.max = personaje.hp_max;
        barra.value = Math.max(0, Number(form.elements.hp_current.value) || 0);
    }

    function marcarCambios() {
        estado.textContent = "Hay cambios sin guardar";
    }

    // Valida campos que no son obligatorios al guardar pero sí para un botón concreto
    function exigir(campos) {
        campos.forEach(function (campo) { campo.required = true; });
        var ok = campos.map(function (campo) { return validarCampo(form, campo); }).every(Boolean);
        campos.forEach(function (campo) { campo.required = false; });
        return ok;
    }

    // ===== Curar / Daño =====
    form.querySelectorAll("[data-campo]").forEach(function (boton) {
        boton.addEventListener("click", function () {
            var cantidad = form.elements[boton.dataset.cantidad];
            if (!exigir([cantidad])) {
                return;
            }

            var campo = form.elements[boton.dataset.campo];
            var maximo = campo.max === "" ? Infinity : Number(campo.max);
            var nuevo = (Number(campo.value) || 0) + Number(boton.dataset.signo) * Number(cantidad.value);
            campo.value = Math.min(maximo, Math.max(0, nuevo));

            validarCampo(form, campo);
            actualizarBarra();
            marcarCambios();
        });
    });

    form.addEventListener("input", function () {
        actualizarBarra();
        marcarCambios();
    });

    // ===== Modificadores temporales =====
    function pintarModificadores() {
        listaMods.innerHTML = "";
        modificadores.forEach(function (m, indice) {
            var li = crearEl("li");
            var texto = crearEl("span", "", m.name + " · " + (NOMBRE_STAT[m.stat] || m.stat) + " ");
            texto.appendChild(crearEl("strong", "", (m.value >= 0 ? "+" : "") + m.value));

            var quitar = crearEl("button", "boton-quitar", "×");
            quitar.type = "button";
            quitar.setAttribute("aria-label", "Quitar " + m.name);
            quitar.addEventListener("click", function () {
                modificadores.splice(indice, 1);
                pintarModificadores();
                marcarCambios();
            });

            li.append(texto, quitar);
            listaMods.appendChild(li);
        });

        if (modificadores.length === 0) {
            listaMods.appendChild(crearEl("li", "", "Sin modificadores activos."));
        }
    }

    document.getElementById("btn-anadir-mod").addEventListener("click", function () {
        var nombre = form.elements.mod_nombre;
        var stat = form.elements.mod_stat;
        var valor = form.elements.mod_valor;

        if (!exigir([nombre, stat, valor])) {
            return;
        }

        modificadores.push({ name: nombre.value.trim(), stat: stat.value, value: Number(valor.value) });
        nombre.value = "";
        stat.value = "";
        valor.value = "";
        pintarModificadores();
        marcarCambios();
    });

    // ===== Guardar partida =====
    form.addEventListener("submit", function (evento) {
        evento.preventDefault();

        if (!validateForm(form)) {
            estado.textContent = "Revisa los campos marcados";
            return;
        }

        var resultado = {
            session_id: partida.id_session,
            character_id: personaje.id_character,
            hp_current: Number(form.elements.hp_current.value),
            resistance: Number(form.elements.resistance.value),
            modifiers: modificadores,
            notes: form.elements.notes.value.trim(),
            status: "completed"
        };

        personaje.hp_current = resultado.hp_current;
        personaje.resistance = resultado.resistance;
        personaje.modifiers = modificadores;
        partida.status = "completed";
        partida.summary = resultado.notes;
        guardarMock("characters", datos.characters);
        guardarMock("sessions", datos.sessions);

        window.location.href = urlVolver;
    });

    function crearModalConfirmacion() {
        var existente = document.getElementById("modal-salir-partida");
        if (existente) {
            return existente;
        }

        var overlay = document.createElement("div");
        overlay.id = "modal-salir-partida";
        overlay.className = "modal-confirmacion";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-labelledby", "modal-salir-titulo");

        overlay.innerHTML =
            '<div class="modal-confirmacion__caja">' +
                '<div class="modal-confirmacion__cabecera">' +
                    '<h2 id="modal-salir-titulo" class="modal-confirmacion__titulo">¿Salir sin guardar?</h2>' +
                    '<button type="button" id="modal-salir-cerrar" class="modal-confirmacion__cerrar" aria-label="Cerrar ventana">×</button>' +
                '</div>' +
                '<div class="modal-confirmacion__cuerpo">' +
                    'Se perderán los cambios realizados en la partida que no hayas guardado. ' +
                    '<strong>Esta acción no se puede deshacer.</strong>' +
                '</div>' +
                '<div class="modal-confirmacion__acciones">' +
                    '<button type="button" id="modal-salir-cancelar" class="modal-confirmacion__btn modal-confirmacion__btn--cancelar">Cancelar</button>' +
                    '<button type="button" id="modal-salir-confirmar" class="modal-confirmacion__btn modal-confirmacion__btn--confirmar">Salir sin guardar</button>' +
                '</div>' +
            '</div>';

        document.body.appendChild(overlay);
        return overlay;
    }

    function abrirModalSalirSinGuardar(onConfirmar) {
        var modal = crearModalConfirmacion();
        var btnCerrar = document.getElementById("modal-salir-cerrar");
        var btnCancelar = document.getElementById("modal-salir-cancelar");
        var btnConfirmar = document.getElementById("modal-salir-confirmar");

        function cerrar() {
            modal.classList.remove("is-open");
            document.removeEventListener("keydown", alPulsarTecla);
        }

        function alPulsarTecla(ev) {
            if (ev.key === "Escape") {
                cerrar();
            }
        }

        btnCerrar.onclick = cerrar;
        btnCancelar.onclick = cerrar;
        btnConfirmar.onclick = function () {
            cerrar();
            if (typeof onConfirmar === "function") {
                onConfirmar();
            }
        };
        modal.onclick = function (ev) {
            if (ev.target === modal) {
                cerrar();
            }
        };

        document.addEventListener("keydown", alPulsarTecla);
        modal.classList.add("is-open");
        btnCancelar.focus();
    }

    document.getElementById("btn-salir-sin-guardar").addEventListener("click", function () {
        abrirModalSalirSinGuardar(function () {
            window.location.href = urlVolver;
        });
    });
})();
