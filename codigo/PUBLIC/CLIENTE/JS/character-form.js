// ============================================================================
// character-form.js - Asistente en 3 pasos (datos -> características -> habilidades e inventario)
// - Valida por paso al avanzar y todo el formulario al guardar (forms.js)
// - Marca en rojo los inputs con error y muestra el mensaje de forms.js
// - En el paso 3 oculta "Siguiente" y muestra "Guardar personaje"
// - Persiste en sessionStorage y redirige a personajes.html
// ============================================================================

(function () {
    "use strict";

    // ===== Constantes =====
    const URL_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    const CLAVE_STORAGE_PERSONAJES = "rpg_personajes_sesion_v1";
    const PAGINA_LISTADO = "personajes.html";
    const RETRATO_DEFECTO = "../IMG/personaje.png";
    const MAX_TAMANO_IMAGEN = 2 * 1024 * 1024; // 2 MB
    const MIMES_VALIDOS = ["image/jpeg", "image/png", "image/webp"];
    const EXT_VALIDAS = [".jpg", ".jpeg", ".png", ".webp"];
    const ULTIMO_PASO = 3;

    const CARACTERISTICAS_DEF = [
        { clave: "strength",     etiqueta: "FUERZA" },
        { clave: "dexterity",    etiqueta: "DESTREZA" },
        { clave: "constitution", etiqueta: "CONSTITUCIÓN" },
        { clave: "intelligence", etiqueta: "INTELIGENCIA" },
        { clave: "wisdom",       etiqueta: "SABIDURÍA" },
        { clave: "charisma",     etiqueta: "CARISMA" }
    ];

    const ETIQUETA_SIGUIENTE = {
        1: "SIGUIENTE: CARACTERÍSTICAS →",
        2: "SIGUIENTE: HABILIDADES E INVENTARIO →"
    };

    // ===== Referencias al DOM =====
    const $ = (id) => document.getElementById(id);

    const form = $("wizard-personaje-form");
    const paneles = Array.from(document.querySelectorAll("[data-step-panel]"));
    const pestanas = Array.from(document.querySelectorAll("[data-step-tab]"));

    const btnAnterior = $("btn-paso-anterior");
    const btnSiguiente = $("btn-paso-siguiente");
    const btnGuardar = $("btn-guardar-personaje");

    const cajaError = $("wizard-mensajes-error");
    const cajaInfo = $("wizard-mensajes-info");
    const etiquetaModo = $("wizard-modo-etiqueta");

    const inputRetrato = $("campo-retrato");
    const textoRetrato = $("texto-archivo-retrato");
    const inputNombre = $("campo-nombre");
    const inputRaza = $("campo-raza");
    const inputClase = $("campo-clase");
    const inputNivel = $("campo-nivel");
    const inputVidaMax = $("campo-vida-max");
    const inputResistenciaMax = $("campo-resistencia-max");

    const rejillaStats = $("rejilla-caracteristicas");
    const filasHabilidades = $("filas-habilidades");
    const filasInventario = $("filas-inventario");

    // ===== Estado =====
    let pasoActivo = 1;
    let idPersonajeEditar = null;
    let registroOriginal = null;
    let retratoDataUrl = null;
    let modalGuardar = null;
    let personajePendienteGuardar = null;
    let sesionUsuario = null;
    const referenciasStats = {};

    if (!inputVidaMax.name) {
        inputVidaMax.name = "hp_max";
    }

    // ===== Utilidades =====
    function escaparHtml(texto) {
        return String(texto)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function esEnteroValido(valor) {
        return valor !== "" && valor !== null && valor !== undefined && Number.isInteger(Number(valor));
    }

    function formatearModificador(puntuacion) {
        if (!esEnteroValido(puntuacion)) {
            return "+0";
        }
        const diff = Math.floor((Number(puntuacion) - 10) / 2);
        return (diff >= 0 ? "+" : "") + diff;
    }

    function pintarErrores(mensajes = []) {
        cajaError.innerHTML = mensajes.map((msg) => "<li>" + escaparHtml(msg) + "</li>").join("");
        cajaError.hidden = mensajes.length === 0;
    }

    function pintarAviso(texto = "") {
        cajaInfo.textContent = texto;
        cajaInfo.hidden = !texto;
    }

    // ===== Errores visuales en cada input =====
    function contenedorDe(input) {
        return input.closest(".campo, .stat-carta, .bloque-lista") || input.parentElement;
    }

    function limpiarErrorInput(input) {
        if (!input) {
            return;
        }
        input.classList.remove("is-error-campo", "campo-invalido");
        input.removeAttribute("aria-invalid");

        const contenedor = contenedorDe(input);
        if (contenedor) {
            const msg = contenedor.querySelector('[data-error-para="' + input.id + '"]');
            if (msg) { msg.remove(); }
        }
        if (input.name && form) {
            const msgForms = form.querySelector('.error-campo[data-campo="' + input.name + '"]');
            if (msgForms) { msgForms.remove(); }
        }
    }

    function marcarErrorInput(input, mensaje) {
        const contenedor = input && contenedorDe(input);
        if (!contenedor) {
            return;
        }
        input.classList.add("is-error-campo");

        let msg = contenedor.querySelector('[data-error-para="' + input.id + '"]');
        if (!msg) {
            msg = document.createElement("span");
            msg.className = "campo-error-msg";
            msg.setAttribute("data-error-para", input.id);
            contenedor.appendChild(msg);
        }
        msg.textContent = mensaje;
    }

    // ===== Características (tarjetas con +/-) =====
    function construirTarjetasCaracteristicas() {
        rejillaStats.innerHTML = "";

        CARACTERISTICAS_DEF.forEach(function (item) {
            const carta = document.createElement("div");
            carta.className = "stat-carta";
            carta.innerHTML =
                '<div class="stat-carta__tit">' + item.etiqueta + "</div>" +
                '<div class="stat-carta__controles">' +
                    '<button type="button" class="stat-carta__paso" aria-label="Reducir ' + item.etiqueta + '">-</button>' +
                    '<input type="number" class="stat-carta__num" name="stat_' + item.clave + '"' +
                        ' data-label="' + item.etiqueta + '" aria-label="' + item.etiqueta + '"' +
                        ' required min="1" max="20" step="1" value="10">' +
                    '<button type="button" class="stat-carta__paso" aria-label="Aumentar ' + item.etiqueta + '">+</button>' +
                "</div>" +
                '<div class="stat-carta__mod-lbl">MODIFICADOR</div>' +
                '<div class="stat-carta__mod-val">+0</div>';

            const [btnMenos, btnMas] = carta.querySelectorAll("button");
            const inputNum = carta.querySelector("input");
            const modVal = carta.querySelector(".stat-carta__mod-val");

            function refrescar() {
                modVal.textContent = formatearModificador(inputNum.value);
                limpiarErrorInput(inputNum);
            }

            function cambiar(delta) {
                const actual = esEnteroValido(inputNum.value) ? Number(inputNum.value) : 10;
                const nuevo = actual + delta;
                if (nuevo >= 1 && nuevo <= 20) {
                    inputNum.value = nuevo;
                    refrescar();
                }
            }

            btnMenos.addEventListener("click", () => cambiar(-1));
            btnMas.addEventListener("click", () => cambiar(1));
            inputNum.addEventListener("input", refrescar);

            rejillaStats.appendChild(carta);
            referenciasStats[item.clave] = { input: inputNum, refrescar: refrescar };
        });
    }

    // ===== Filas dinámicas (habilidades / inventario) =====
    function agregarFila(contenedor, placeholderNombre, datos) {
        const indice = contenedor.querySelectorAll(".fila-item").length + 1;
        const prefijo = contenedor === filasHabilidades ? "habilidad" : "objeto";
        const etiqueta = prefijo === "habilidad" ? "Habilidad " : "Objeto ";
        const cantidad = datos && datos.quantity !== undefined ? datos.quantity : 1;

        const fila = document.createElement("div");
        fila.className = "fila-item";
        fila.innerHTML =
            '<input type="text" class="js-fila-nombre" name="' + prefijo + "_nombre_" + indice + '"' +
                ' data-label="' + etiqueta + indice + '" placeholder="' + placeholderNombre + '" required>' +
            '<input type="number" class="js-fila-cantidad" name="' + prefijo + "_cantidad_" + indice + '"' +
                ' data-label="Cantidad (' + prefijo + " " + indice + ')" placeholder="Cant."' +
                ' required min="1" step="1" value="' + cantidad + '">' +
            '<button type="button" class="fila-item__quitar" aria-label="Quitar fila">×</button>';

        const inpNom = fila.querySelector(".js-fila-nombre");
        const inpCant = fila.querySelector(".js-fila-cantidad");
        inpNom.value = (datos && datos.name) || ""; // por value para evitar romper el HTML con comillas

        [inpNom, inpCant].forEach((inp) => inp.addEventListener("input", () => limpiarErrorInput(inp)));
        fila.querySelector(".fila-item__quitar").addEventListener("click", () => fila.remove());

        contenedor.appendChild(fila);
    }

    function poblarFilas(contenedor, items, placeholderNombre) {
        contenedor.innerHTML = "";
        (Array.isArray(items) ? items : []).forEach((dato) => agregarFila(contenedor, placeholderNombre, dato));
    }

    function leerFilas(contenedor) {
        return Array.from(contenedor.querySelectorAll(".fila-item")).map((fila) => ({
            name: fila.querySelector(".js-fila-nombre").value.trim(),
            quantity: Number(fila.querySelector(".js-fila-cantidad").value)
        }));
    }

    // ===== Imagen =====
    function comprobarImagen(archivo) {
        if (!archivo) {
            return null;
        }
        const nombre = (archivo.name || "").toLowerCase();
        const okExt = EXT_VALIDAS.some((ext) => nombre.endsWith(ext));
        const okMime = MIMES_VALIDOS.includes(archivo.type);

        if (!okExt && !okMime) {
            return "La imagen debe ser JPG, PNG o WEBP.";
        }
        if (archivo.size > MAX_TAMANO_IMAGEN) {
            return "La imagen no puede superar los 2 MB.";
        }
        return null;
    }

    function errorImagenSeleccionada() {
        return comprobarImagen(inputRetrato && inputRetrato.files && inputRetrato.files[0]);
    }

    function leerImagenComoDataUrl(archivo, maxLado, callback) {
        const reader = new FileReader();
        reader.onload = function () {
            const img = new Image();
            img.onload = function () {
                const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * escala);
                canvas.height = Math.round(img.height * escala);
                canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
                callback(canvas.toDataURL("image/webp", 0.85));
            };
            img.onerror = () => callback(reader.result);
            img.src = reader.result;
        };
        reader.readAsDataURL(archivo);
    }

    // ===== Navegación entre pasos =====
    function irAPaso(num) {
        pasoActivo = num;
        pintarErrores();

        paneles.forEach((panel) => {
            panel.hidden = Number(panel.dataset.stepPanel) !== pasoActivo;
        });

        pestanas.forEach((tab) => {
            const p = Number(tab.dataset.stepTab);
            const badge = tab.querySelector("[data-step-badge]");
            tab.classList.toggle("is-current", p === pasoActivo);
            tab.classList.toggle("is-done", p < pasoActivo);
            if (badge) {
                badge.textContent = p < pasoActivo ? "✓" : String(p);
            }
        });

        btnAnterior.hidden = pasoActivo === 1;
        btnSiguiente.hidden = pasoActivo === ULTIMO_PASO;
        btnGuardar.hidden = pasoActivo !== ULTIMO_PASO;

        if (ETIQUETA_SIGUIENTE[pasoActivo]) {
            btnSiguiente.textContent = ETIQUETA_SIGUIENTE[pasoActivo];
        }
    }

    // Valida los campos de un paso con forms.js (o con la validación nativa si no está cargado)
    function validarPaso(numPaso) {
        const panel = form.querySelector('[data-step-panel="' + numPaso + '"]');
        if (!panel) {
            return true;
        }
        if (typeof clearErrors === "function") {
            clearErrors(form);
        }

        let primerInvalido = null;
        panel.querySelectorAll("input, select, textarea").forEach((campo) => {
            if (!campo.name || campo.disabled || campo.type === "file") {
                return;
            }
            const ok = typeof validarCampo === "function" ? validarCampo(form, campo) : campo.checkValidity();
            if (!ok && !primerInvalido) {
                primerInvalido = campo;
            }
        });

        if (numPaso === 1) {
            const errImg = errorImagenSeleccionada();
            pintarErrores(errImg ? [errImg] : []);
            if (errImg && !primerInvalido) {
                primerInvalido = inputRetrato;
            }
        }

        if (primerInvalido) {
            primerInvalido.focus();
        }
        return !primerInvalido;
    }

    // ===== Modal de confirmación =====
    function construirModalGuardar() {
        if (modalGuardar) {
            return modalGuardar;
        }

        const backdrop = document.createElement("div");
        backdrop.className = "pj-modal-backdrop";
        backdrop.hidden = true;
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");
        backdrop.setAttribute("aria-labelledby", "pj-modal-guardar-titulo");
        backdrop.innerHTML =
            '<div class="pj-modal">' +
                '<div class="pj-modal__cab">' +
                    '<h2 id="pj-modal-guardar-titulo" class="pj-modal__titulo"></h2>' +
                    '<button type="button" class="pj-modal__cerrar" aria-label="Cerrar ventana">×</button>' +
                "</div>" +
                '<div class="pj-modal__cuerpo"><p class="pj-modal__texto">' +
                    "¿Estás seguro de que quieres guardar todos los datos del personaje? " +
                    "<b>Se actualizará su ficha con los cambios introducidos.</b></p></div>" +
                '<div class="pj-modal__pie">' +
                    '<button type="button" class="btn btn--parchment pj-modal__cancelar">CANCELAR</button>' +
                    '<button type="button" class="btn-wf btn-wf--oscuro pj-modal__confirmar">CONFIRMAR</button>' +
                "</div>" +
            "</div>";
        document.body.appendChild(backdrop);

        const titulo = backdrop.querySelector(".pj-modal__titulo");
        const btnCancelar = backdrop.querySelector(".pj-modal__cancelar");

        function cerrar() {
            backdrop.hidden = true;
            document.body.classList.remove("pj-modal-abierto");
            personajePendienteGuardar = null;
            btnGuardar.focus();
        }

        function confirmar() {
            if (!personajePendienteGuardar) {
                cerrar();
                return;
            }
            const { datos, eraEdicion } = personajePendienteGuardar;
            cerrar();

            guardarEnSesion(datos, eraEdicion)
                .then(() => { window.location.href = PAGINA_LISTADO; })
                .catch((err) => {
                    console.error("Error al guardar personaje:", err);
                    pintarErrores(["No se pudo guardar el personaje en la sesión."]);
                });

            showJSON(datos);
        }

        backdrop.querySelector(".pj-modal__cerrar").addEventListener("click", cerrar);
        btnCancelar.addEventListener("click", cerrar);
        backdrop.querySelector(".pj-modal__confirmar").addEventListener("click", confirmar);
        backdrop.addEventListener("click", (e) => { if (e.target === backdrop) { cerrar(); } });
        document.addEventListener("keydown", (e) => {
            if (!backdrop.hidden && e.key === "Escape") { cerrar(); }
        });

        modalGuardar = {
            abrir: function (datos, eraEdicion) {
                personajePendienteGuardar = { datos: datos, eraEdicion: eraEdicion };
                titulo.textContent = "¿GUARDAR A " + (datos.name || "este personaje") + "?";
                backdrop.hidden = false;
                document.body.classList.add("pj-modal-abierto");
                btnCancelar.focus();
            }
        };
        return modalGuardar;
    }

    // ===== Serialización y persistencia =====
    function serializarPersonaje() {
        const stats = {};
        CARACTERISTICAS_DEF.forEach((def) => {
            stats[def.clave] = Number(referenciasStats[def.clave].input.value);
        });

        return {
            id_character: idPersonajeEditar,
            user_id: sesionUsuario && sesionUsuario.id !== undefined
                ? sesionUsuario.id
                : (registroOriginal ? registroOriginal.user_id : 2),
            name: inputNombre.value.trim(),
            race: inputRaza.value.trim(),
            class: inputClase.value.trim(),
            level: Number(inputNivel.value),
            image: retratoDataUrl || (registroOriginal && registroOriginal.image) || RETRATO_DEFECTO,
            hp_max: Number(inputVidaMax.value),
            resistance: inputResistenciaMax.value === "" ? 0 : Number(inputResistenciaMax.value),
            stats: stats,
            skills: leerFilas(filasHabilidades),
            inventory: leerFilas(filasInventario),
            modifiers: registroOriginal && Array.isArray(registroOriginal.modifiers) ? registroOriginal.modifiers : [],
            campaign: registroOriginal ? (registroOriginal.campaign || null) : null
        };
    }

    function obtenerListaPersonajesBase() {
        try {
            const guardada = JSON.parse(sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES));
            if (Array.isArray(guardada)) {
                return Promise.resolve(guardada);
            }
        } catch (e) {
            // Continuar al fetch del mock
        }

        return fetch(URL_MOCK_PERSONAJES)
            .then((resp) => (resp.ok ? resp.json() : []))
            .then((lista) => (Array.isArray(lista) ? lista : []))
            .catch(() => []);
    }

    function guardarEnSesion(personaje, eraEdicion) {
        return obtenerListaPersonajesBase().then(function (listaBase) {
            const lista = listaBase.slice();
            const idx = eraEdicion && personaje.id_character !== null
                ? lista.findIndex((item) => Number(item.id_character) === Number(personaje.id_character))
                : -1;

            if (idx !== -1) {
                lista[idx] = personaje;
            } else {
                if (!eraEdicion || personaje.id_character === null) {
                    personaje.id_character = lista.reduce((max, item) => Math.max(max, Number(item.id_character) || 0), 0) + 1;
                }
                lista.push(personaje);
            }

            sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(lista));
            if (typeof guardarMock === "function") {
                guardarMock("characters", lista);
            }
            return personaje;
        });
    }

    // ===== Modo edición =====
    function cargarDatosEdicion(pj) {
        registroOriginal = pj;
        idPersonajeEditar = pj.id_character;

        etiquetaModo.textContent = "EDITAR PERSONAJE #" + pj.id_character;
        document.title = "Editar personaje - RPG Manager";

        inputNombre.value = pj.name || "";
        inputRaza.value = pj.race || "";
        inputClase.value = pj.class || "";
        inputNivel.value = pj.level || 1;
        inputVidaMax.value = pj.hp_max !== undefined ? pj.hp_max : 40;
        inputResistenciaMax.value = pj.resistance !== undefined ? pj.resistance : 20;

        const imagen = String(pj.image || "");
        retratoDataUrl = imagen.startsWith("data:image/") ? imagen : null;
        textoRetrato.textContent = "Archivo: " +
            (retratoDataUrl ? "retrato-guardado.webp" : (imagen.split("/").pop() || RETRATO_DEFECTO));

        if (pj.stats) {
            CARACTERISTICAS_DEF.forEach((def) => {
                if (pj.stats[def.clave] !== undefined) {
                    referenciasStats[def.clave].input.value = pj.stats[def.clave];
                    referenciasStats[def.clave].refrescar();
                }
            });
        }

        poblarFilas(filasHabilidades, pj.skills, "Habilidad");
        poblarFilas(filasInventario, pj.inventory, "Objeto");

        pintarAviso('Cargado personaje "' + (pj.name || "#" + pj.id_character) + '" para edición.');
    }

    function comprobarParametroId() {
        const idStr = new URLSearchParams(window.location.search).get("id");
        if (!idStr) {
            return;
        }
        obtenerListaPersonajesBase().then(function (lista) {
            const pj = lista.find((item) => Number(item.id_character) === Number(idStr));
            if (pj) {
                cargarDatosEdicion(pj);
            } else {
                pintarErrores(["No existe ningún personaje con id=" + idStr + "."]);
            }
        });
    }

    // ===== Eventos =====
    [inputNombre, inputRaza, inputClase, inputNivel, inputVidaMax, inputResistenciaMax].forEach((campo) => {
        if (campo) {
            campo.addEventListener("input", () => limpiarErrorInput(campo));
        }
    });

    if (inputRetrato) {
        inputRetrato.addEventListener("change", function () {
            const archivo = inputRetrato.files && inputRetrato.files[0];
            limpiarErrorInput(inputRetrato);
            pintarErrores();
            retratoDataUrl = null;

            if (!archivo) {
                textoRetrato.textContent = "JPG, PNG o WEBP · máx. 2 MB";
                return;
            }
            textoRetrato.textContent = archivo.name;

            const err = comprobarImagen(archivo);
            if (err) {
                pintarErrores([err]);
                marcarErrorInput(inputRetrato, err);
                return;
            }
            leerImagenComoDataUrl(archivo, 320, (dataUrl) => { retratoDataUrl = dataUrl; });
        });
    }

    $("btn-anadir-habilidad").addEventListener("click", () => agregarFila(filasHabilidades, "Nombre de habilidad"));
    $("btn-anadir-objeto").addEventListener("click", () => agregarFila(filasInventario, "Nombre de objeto"));

    btnAnterior.addEventListener("click", () => {
        if (pasoActivo > 1) { irAPaso(pasoActivo - 1); }
    });

    btnSiguiente.addEventListener("click", () => {
        if (validarPaso(pasoActivo)) { irAPaso(pasoActivo + 1); }
    });

    pestanas.forEach((tab) => {
        tab.addEventListener("click", function () {
            const destino = Number(tab.dataset.stepTab);
            // Hacia atrás se navega libre; hacia delante hay que validar cada paso intermedio
            for (let p = pasoActivo; p < destino; p++) {
                irAPaso(p);
                if (!validarPaso(p)) { return; }
            }
            irAPaso(destino);
        });
    });

    form.addEventListener("submit", function (evento) {
        evento.preventDefault();

        const errorImagen = errorImagenSeleccionada();
        const todoValido = typeof validateForm === "function" ? validateForm(form) : form.checkValidity();

        if (!todoValido || errorImagen) {
            const primerInvalido = todoValido ? null : form.querySelector(".campo-invalido");
            const panel = primerInvalido && primerInvalido.closest("[data-step-panel]");
            if (panel) {
                irAPaso(Number(panel.dataset.stepPanel));
                primerInvalido.focus();
            }
            pintarErrores(errorImagen ? [errorImagen] : []);
            return;
        }

        pintarErrores();
        construirModalGuardar().abrir(serializarPersonaje(), idPersonajeEditar !== null);
    });

    // ===== Inicio =====
    if (window.sesionLista && typeof window.sesionLista.then === "function") {
        window.sesionLista.then((user) => { sesionUsuario = user; });
    }
    construirTarjetasCaracteristicas();
    comprobarParametroId();
    pintarAviso();
    irAPaso(1);
})();