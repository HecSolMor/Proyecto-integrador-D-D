// ============================================================================
// character-form.js - Asistente en 3 pasos (08.1 -> 08.2 -> 08.3) en un HTML
// - Valida por paso al avanzar y valida todo al guardar -> showJSON
// - Marca en rojo los inputs con error y muestra mensaje debajo de cada campo
// - En el paso 3 oculta el botón "Siguiente" y muestra "Guardar personaje"
// - Persiste en sessionStorage, muestra alert y redirige a personajes.html
// ============================================================================

(function () {
    var URL_MOCK_PERSONAJES = "../../../MOCK/characters.json";
    var CLAVE_STORAGE_PERSONAJES = "rpg_personajes_sesion_v1";
    var PAGINA_LISTADO = "personajes.html";
    var MAX_TAMANO_IMAGEN = 2 * 1024 * 1024; // 2 MB
    var MIMES_VALIDOS = ["image/jpeg", "image/png", "image/webp"];
    var EXT_VALIDAS = [".jpg", ".jpeg", ".png", ".webp"];

    var CARACTERISTICAS_DEF = [
        { clave: "strength",     etiqueta: "FUERZA" },
        { clave: "dexterity",    etiqueta: "DESTREZA" },
        { clave: "constitution", etiqueta: "CONSTITUCIÓN" },
        { clave: "intelligence", etiqueta: "INTELIGENCIA" },
        { clave: "wisdom",       etiqueta: "SABIDURÍA" },
        { clave: "charisma",     etiqueta: "CARISMA" }
    ];

    var ETIQUETA_SIGUIENTE = {
        1: "SIGUIENTE: CARACTERÍSTICAS →",
        2: "SIGUIENTE: HABILIDADES E INVENTARIO →"
    };

    var form = document.getElementById("wizard-personaje-form");
    var paneles = Array.prototype.slice.call(document.querySelectorAll("[data-step-panel]"));
    var pestanas = Array.prototype.slice.call(document.querySelectorAll("[data-step-tab]"));

    var btnAnterior = document.getElementById("btn-paso-anterior");
    var btnSiguiente = document.getElementById("btn-paso-siguiente");
    var btnGuardar = document.getElementById("btn-guardar-personaje");

    var cajaError = document.getElementById("wizard-mensajes-error");
    var cajaInfo = document.getElementById("wizard-mensajes-info");
    var etiquetaModo = document.getElementById("wizard-modo-etiqueta");

    var inputRetrato = document.getElementById("campo-retrato");
    var textoRetrato = document.getElementById("texto-archivo-retrato");
    var inputNombre = document.getElementById("campo-nombre");
    var inputRaza = document.getElementById("campo-raza");
    var inputClase = document.getElementById("campo-clase");
    var inputNivel = document.getElementById("campo-nivel");
    var inputVidaMax = document.getElementById("campo-vida-max");
    var inputResistenciaMax = document.getElementById("campo-resistencia-max");
    var inputVidaActual = document.getElementById("campo-vida-actual");

    var rejillaStats = document.getElementById("rejilla-caracteristicas");
    var filasHabilidades = document.getElementById("filas-habilidades");
    var filasInventario = document.getElementById("filas-inventario");

    var btnAddHabilidad = document.getElementById("btn-anadir-habilidad");
    var btnAddObjeto = document.getElementById("btn-anadir-objeto");

    var pasoActivo = 1;
    var idPersonajeEditar = null;
    var registroOriginal = null;
    var archivoRetratoNombre = "default.png";
    var sesionUsuario = null;
    var referenciasStats = {};

    var personajePendienteGuardar = null;
    var refsModalGuardar = null;

    function escaparHtml(texto) {
        return String(texto)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function esEnteroValido(valor) {
        if (valor === "" || valor === null || valor === undefined) {
            return false;
        }
        return Number.isInteger(Number(valor));
    }

    function formatearModificador(puntuacion) {
        if (!esEnteroValido(puntuacion)) {
            return "+0";
        }
        var diff = Math.floor((Number(puntuacion) - 10) / 2);
        return (diff >= 0 ? "+" : "") + diff;
    }

    function pintarErrores(mensajes) {
        if (!mensajes || mensajes.length === 0) {
            cajaError.innerHTML = "";
            cajaError.hidden = true;
            return;
        }
        var items = mensajes.map(function (msg) {
            return "<li>" + escaparTexto(msg) + "</li>";
        }).join("");
        cajaError.innerHTML = "<strong>Corrige los siguientes puntos:</strong><ul>" + items + "</ul>";
        cajaError.hidden = false;
    }

    function pintarAviso(texto) {
        if (!texto) {
            cajaInfo.textContent = "";
            cajaInfo.hidden = true;
            return;
        }
        cajaInfo.textContent = texto;
        cajaInfo.hidden = false;
    }

    // ===== Errores visuales en cada input =====
    function limpiarErrorInput(input) {
        if (!input) {
            return;
        }
        input.classList.remove("is-error-campo");
        var contenedor = input.closest(".campo, .stat-carta, .bloque-lista") || input.parentElement;
        if (!contenedor) {
            return;
        }
        var msgExistente = contenedor.querySelector('[data-error-para="' + input.id + '"]');
        if (msgExistente) {
            msgExistente.remove();
        }
    }

    function marcarErrorInput(input, mensaje) {
        if (!input) {
            return;
        }
        input.classList.add("is-error-campo");
        var contenedor = input.closest(".campo, .stat-carta, .bloque-lista") || input.parentElement;
        if (!contenedor) {
            return;
        }
        var msgExistente = contenedor.querySelector('[data-error-para="' + input.id + '"]');
        if (!msgExistente) {
            msgExistente = document.createElement("span");
            msgExistente.className = "campo-error-msg";
            msgExistente.setAttribute("data-error-para", input.id);
            contenedor.appendChild(msgExistente);
        }
        msgExistente.textContent = mensaje;
    }

    function limpiarErroresFila(fila) {
        if (!fila) {
            return;
        }
        Array.prototype.slice.call(fila.querySelectorAll("input")).forEach(function (inp) {
            inp.classList.remove("is-error-campo");
        });
        var msgFila = fila.querySelector(".fila-error-msg");
        if (msgFila) {
            msgFila.remove();
        }
    }

    function marcarErrorFila(fila, inputsConError, mensaje) {
        if (!fila) {
            return;
        }
        (inputsConError || []).forEach(function (inp) {
            if (inp) {
                inp.classList.add("is-error-campo");
            }
        });
        var msgFila = fila.querySelector(".fila-error-msg");
        if (!msgFila) {
            msgFila = document.createElement("p");
            msgFila.className = "fila-error-msg";
            fila.appendChild(msgFila);
        }
        msgFila.textContent = mensaje;
    }

    function limpiarTodosLosErroresCampos() {
        [
            inputNombre,
            inputRaza,
            inputClase,
            inputNivel,
            inputVidaMax,
            inputResistenciaMax,
            inputVidaActual,
            inputRetrato
        ].forEach(limpiarErrorInput);

        CARACTERISTICAS_DEF.forEach(function (def) {
            if (referenciasStats[def.clave]) {
                limpiarErrorInput(referenciasStats[def.clave].input);
            }
        });

        Array.prototype.slice.call(form.querySelectorAll(".fila-item")).forEach(limpiarErroresFila);
    }

    function construirTarjetasCaracteristicas() {
        rejillaStats.innerHTML = "";

        CARACTERISTICAS_DEF.forEach(function (item) {
            var carta = document.createElement("div");
            carta.className = "stat-carta";

            var titulo = document.createElement("div");
            titulo.className = "stat-carta__tit";
            titulo.textContent = item.etiqueta;

            var controles = document.createElement("div");
            controles.className = "stat-carta__controles";

            var btnMenos = document.createElement("button");
            btnMenos.type = "button";
            btnMenos.className = "stat-carta__paso";
            btnMenos.textContent = "-";
            btnMenos.setAttribute("aria-label", "Reducir " + item.etiqueta);

            var inputNum = document.createElement("input");
            inputNum.type = "number";
            inputNum.className = "stat-carta__num";
            inputNum.min = "1";
            inputNum.max = "20";
            inputNum.step = "1";
            inputNum.value = "10";
            inputNum.setAttribute("aria-label", item.etiqueta);

            var btnMas = document.createElement("button");
            btnMas.type = "button";
            btnMas.className = "stat-carta__paso";
            btnMas.textContent = "+";
            btnMas.setAttribute("aria-label", "Aumentar " + item.etiqueta);

            var modLbl = document.createElement("div");
            modLbl.className = "stat-carta__mod-lbl";
            modLbl.textContent = "MODIFICADOR";

            var modVal = document.createElement("div");
            modVal.className = "stat-carta__mod-val";
            modVal.textContent = "+0";

            function refrescarMod() {
                modVal.textContent = formatearModificador(inputNum.value);
                limpiarErrorInput(inputNum);
            }

            btnMenos.addEventListener("click", function () {
                var actual = esEnteroValido(inputNum.value) ? Number(inputNum.value) : 10;
                if (actual > 1) {
                    inputNum.value = actual - 1;
                    refrescarMod();
                }
            });

            btnMas.addEventListener("click", function () {
                var actual = esEnteroValido(inputNum.value) ? Number(inputNum.value) : 10;
                if (actual < 20) {
                    inputNum.value = actual + 1;
                    refrescarMod();
                }
            });

            inputNum.addEventListener("input", refrescarMod);

            controles.appendChild(btnMenos);
            controles.appendChild(inputNum);
            controles.appendChild(btnMas);

            carta.appendChild(titulo);
            carta.appendChild(controles);
            carta.appendChild(modLbl);
            carta.appendChild(modVal);
            rejillaStats.appendChild(carta);

            referenciasStats[item.clave] = {
                input: inputNum,
                etiqueta: item.etiqueta,
                refrescar: refrescarMod
            };
        });
    }

    function agregarFilaNumerica(contenedor, placeholderNombre, placeholderNum, datos) {
        var fila = document.createElement("div");
        fila.className = "fila-item";

        var inpNom = document.createElement("input");
        inpNom.type = "text";
        inpNom.className = "js-fila-nombre";
        inpNom.placeholder = placeholderNombre;
        inpNom.value = (datos && datos.name) ? datos.name : "";

        var inpCant = document.createElement("input");
        inpCant.type = "number";
        inpCant.className = "js-fila-cantidad";
        inpCant.min = "1";
        inpCant.step = "1";
        inpCant.placeholder = placeholderNum;
        inpCant.value = (datos && datos.quantity !== undefined) ? datos.quantity : 1;

        var btnQuitar = document.createElement("button");
        btnQuitar.type = "button";
        btnQuitar.className = "fila-item__quitar";
        btnQuitar.textContent = "×";
        btnQuitar.setAttribute("aria-label", "Quitar fila");
        btnQuitar.addEventListener("click", function () {
            fila.remove();
        });

        inpNom.addEventListener("input", function () {
            limpiarErroresFila(fila);
        });
        inpCant.addEventListener("input", function () {
            limpiarErroresFila(fila);
        });

        fila.appendChild(inpNom);
        fila.appendChild(inpCant);
        fila.appendChild(btnQuitar);
        contenedor.appendChild(fila);
    }

    function comprobarImagen(archivo) {
        if (!archivo) {
            return null;
        }
        var nombre = (archivo.name || "").toLowerCase();
        var okExt = EXT_VALIDAS.some(function (ext) {
            return nombre.endsWith(ext);
        });
        var okMime = MIMES_VALIDOS.indexOf(archivo.type) !== -1;

        if (!okExt && !okMime) {
            return "La imagen debe ser JPG, PNG o WEBP.";
        }
        if (archivo.size > MAX_TAMANO_IMAGEN) {
            return "La imagen no puede superar los 2 MB.";
        }
        return null;
    }

    function irAPaso(num) {
        pasoActivo = num;
        pintarErrores([]);

        paneles.forEach(function (panel) {
            var p = Number(panel.dataset.stepPanel);
            panel.hidden = (p !== pasoActivo);
        });

        pestanas.forEach(function (tab) {
            var p = Number(tab.dataset.stepTab);
            var badge = tab.querySelector("[data-step-badge]");
            tab.classList.remove("is-current", "is-done");

            if (p === pasoActivo) {
                tab.classList.add("is-current");
                if (badge) { badge.textContent = String(p); }
            } else if (p < pasoActivo) {
                tab.classList.add("is-done");
                if (badge) { badge.textContent = "✓"; }
            } else {
                if (badge) { badge.textContent = String(p); }
            }
        });

        btnAnterior.hidden = (pasoActivo === 1);
        btnSiguiente.hidden = (pasoActivo === 3);
        btnGuardar.hidden = (pasoActivo !== 3);

        if (ETIQUETA_SIGUIENTE[pasoActivo]) {
            btnSiguiente.textContent = ETIQUETA_SIGUIENTE[pasoActivo];
        }
    }

    function validarPaso1(mostrarEnCampos) {
        var fallos = [];
        var nombre = (inputNombre.value || "").trim();
        var raza = (inputRaza.value || "").trim();
        var clase = (inputClase.value || "").trim();

        if (mostrarEnCampos) {
            [inputNombre, inputRaza, inputClase, inputNivel, inputVidaMax, inputResistenciaMax, inputVidaActual, inputRetrato]
                .forEach(limpiarErrorInput);
        }

        if (nombre.length < 2 || nombre.length > 40) {
            var msgNombre = "El nombre es obligatorio y debe tener entre 2 y 40 caracteres.";
            fallos.push(msgNombre);
            if (mostrarEnCampos) { marcarErrorInput(inputNombre, msgNombre); }
        }

        if (!raza) {
            var msgRaza = "La raza es obligatoria.";
            fallos.push(msgRaza);
            if (mostrarEnCampos) { marcarErrorInput(inputRaza, msgRaza); }
        }

        if (!clase) {
            var msgClase = "La clase es obligatoria.";
            fallos.push(msgClase);
            if (mostrarEnCampos) { marcarErrorInput(inputClase, msgClase); }
        }

        if (!esEnteroValido(inputNivel.value) || Number(inputNivel.value) < 1 || Number(inputNivel.value) > 20) {
            var msgNivel = "El nivel es obligatorio y debe ser un entero entre 1 y 20.";
            fallos.push(msgNivel);
            if (mostrarEnCampos) { marcarErrorInput(inputNivel, msgNivel); }
        }

        if (!esEnteroValido(inputVidaMax.value) || Number(inputVidaMax.value) < 1) {
            var msgVidaMax = "La vida máxima es obligatoria y debe ser un entero ≥ 1.";
            fallos.push(msgVidaMax);
            if (mostrarEnCampos) { marcarErrorInput(inputVidaMax, msgVidaMax); }
        }

        if (!esEnteroValido(inputVidaActual.value) || Number(inputVidaActual.value) < 0) {
            var msgVidaAct = "Los PV actuales son obligatorios y deben ser un entero ≥ 0.";
            fallos.push(msgVidaAct);
            if (mostrarEnCampos) { marcarErrorInput(inputVidaActual, msgVidaAct); }
        } else if (esEnteroValido(inputVidaMax.value) && Number(inputVidaActual.value) > Number(inputVidaMax.value)) {
            var msgSupera = "Los PV actuales no pueden superar a la vida máxima.";
            fallos.push(msgSupera);
            if (mostrarEnCampos) { marcarErrorInput(inputVidaActual, msgSupera); }
        }

        if (inputResistenciaMax.value !== "" && !esEnteroValido(inputResistenciaMax.value)) {
            var msgRes = "La resistencia máxima debe ser un número entero.";
            fallos.push(msgRes);
            if (mostrarEnCampos) { marcarErrorInput(inputResistenciaMax, msgRes); }
        }

        if (inputRetrato.files && inputRetrato.files[0]) {
            var errImg = comprobarImagen(inputRetrato.files[0]);
            if (errImg) {
                fallos.push(errImg);
                if (mostrarEnCampos) { marcarErrorInput(inputRetrato, errImg); }
            }
        }

        return fallos;
    }

    function validarPaso2(mostrarEnCampos) {
        var fallos = [];
        CARACTERISTICAS_DEF.forEach(function (def) {
            var ref = referenciasStats[def.clave];
            var val = ref.input.value;
            if (mostrarEnCampos) {
                limpiarErrorInput(ref.input);
            }
            if (!esEnteroValido(val) || Number(val) < 1 || Number(val) > 20) {
                var msgStat = def.etiqueta + " es obligatoria y debe ser un entero entre 1 y 20.";
                fallos.push(msgStat);
                if (mostrarEnCampos) {
                    marcarErrorInput(ref.input, "Entero 1–20");
                }
            }
        });
        return fallos;
    }

    function validarPaso3(mostrarEnCampos) {
        var fallos = [];

        Array.prototype.slice.call(filasHabilidades.querySelectorAll(".fila-item")).forEach(function (fila, i) {
            var inpNom = fila.querySelector(".js-fila-nombre");
            var inpCant = fila.querySelector(".js-fila-cantidad");
            var nom = (inpNom.value || "").trim();
            var cant = inpCant.value;
            var malos = [];

            if (mostrarEnCampos) {
                limpiarErroresFila(fila);
            }

            if (!nom) {
                malos.push(inpNom);
                fallos.push("Habilidad " + (i + 1) + ": el nombre es obligatorio.");
            }
            if (!esEnteroValido(cant) || Number(cant) < 1) {
                malos.push(inpCant);
                fallos.push("Habilidad " + (i + 1) + ": la cantidad es obligatoria y debe ser un entero ≥ 1.");
            }

            if (mostrarEnCampos && malos.length > 0) {
                var txt = !nom && (!esEnteroValido(cant) || Number(cant) < 1)
                    ? "Nombre obligatorio y cantidad entera ≥ 1."
                    : (!nom ? "El nombre es obligatorio." : "La cantidad debe ser un entero ≥ 1.");
                marcarErrorFila(fila, malos, txt);
            }
        });

        Array.prototype.slice.call(filasInventario.querySelectorAll(".fila-item")).forEach(function (fila, i) {
            var inpNom = fila.querySelector(".js-fila-nombre");
            var inpCant = fila.querySelector(".js-fila-cantidad");
            var nom = (inpNom.value || "").trim();
            var cant = inpCant.value;
            var malos = [];

            if (mostrarEnCampos) {
                limpiarErroresFila(fila);
            }

            if (!nom) {
                malos.push(inpNom);
                fallos.push("Objeto de inventario " + (i + 1) + ": el nombre es obligatorio.");
            }
            if (!esEnteroValido(cant) || Number(cant) < 1) {
                malos.push(inpCant);
                fallos.push("Objeto de inventario " + (i + 1) + ": la cantidad es obligatoria y debe ser un entero ≥ 1.");
            }

            if (mostrarEnCampos && malos.length > 0) {
                var txtInv = !nom && (!esEnteroValido(cant) || Number(cant) < 1)
                    ? "Nombre obligatorio y cantidad entera ≥ 1."
                    : (!nom ? "El nombre es obligatorio." : "La cantidad debe ser un entero ≥ 1.");
                marcarErrorFila(fila, malos, txtInv);
            }
        });

        return fallos;
    }

    function validarPasoPorNumero(num, mostrarEnCampos) {
        if (num === 1) { return validarPaso1(Boolean(mostrarEnCampos)); }
        if (num === 2) { return validarPaso2(Boolean(mostrarEnCampos)); }
        if (num === 3) { return validarPaso3(Boolean(mostrarEnCampos)); }
        return [];
    }

    function validarFormularioCompleto(mostrarEnCampos) {
        return validarPaso1(mostrarEnCampos)
            .concat(validarPaso2(mostrarEnCampos))
            .concat(validarPaso3(mostrarEnCampos));
    }

    function construirModalGuardar() {
        if (refsModalGuardar) {
            return refsModalGuardar;
        }

        var backdrop = document.createElement("div");
        backdrop.className = "pj-modal-backdrop";
        backdrop.hidden = true;
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");
        backdrop.setAttribute("aria-labelledby", "pj-modal-guardar-titulo");

        var dialog = document.createElement("div");
        dialog.className = "pj-modal";

        var cabecera = document.createElement("div");
        cabecera.className = "pj-modal__cab";

        var titulo = document.createElement("h2");
        titulo.id = "pj-modal-guardar-titulo";
        titulo.className = "pj-modal__titulo";
        titulo.textContent = "¿GUARDAR PERSONAJE?";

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
        mensaje.innerHTML = "¿Estás seguro de que quieres guardar todos los datos del personaje? <b>Se actualizará su ficha con los cambios introducidos.</b>";

        cuerpo.appendChild(mensaje);

        var pie = document.createElement("div");
        pie.className = "pj-modal__pie";

        var btnCancelar = document.createElement("button");
        btnCancelar.type = "button";
        btnCancelar.className = "btn btn--parchment pj-modal__cancelar";
        btnCancelar.textContent = "CANCELAR";

        var btnConfirmar = document.createElement("button");
        btnConfirmar.type = "button";
        btnConfirmar.className = "btn-wf btn-wf--oscuro";
        btnConfirmar.textContent = "CONFIRMAR";

        pie.appendChild(btnCancelar);
        pie.appendChild(btnConfirmar);

        dialog.appendChild(cabecera);
        dialog.appendChild(cuerpo);
        dialog.appendChild(pie);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        function cerrarModalGuardar() {
            backdrop.hidden = true;
            document.body.classList.remove("pj-modal-abierto");
            personajePendienteGuardar = null;
            if (btnGuardar && typeof btnGuardar.focus === "function") {
                btnGuardar.focus();
            }
        }

        function confirmarGuardado() {
            if (!personajePendienteGuardar) {
                cerrarModalGuardar();
                return;
            }
            var datos = personajePendienteGuardar.datos;
            var eraEdicion = personajePendienteGuardar.eraEdicion;

            cerrarModalGuardar();

            if (typeof showJSON === "function") {
                showJSON(datos);
            }

            guardarEnSesion(datos, eraEdicion).then(function () {
                window.location.href = PAGINA_LISTADO;
            });
        }

        btnCerrar.addEventListener("click", cerrarModalGuardar);
        btnCancelar.addEventListener("click", cerrarModalGuardar);
        btnConfirmar.addEventListener("click", confirmarGuardado);

        backdrop.addEventListener("click", function (evento) {
            if (evento.target === backdrop) {
                cerrarModalGuardar();
            }
        });

        document.addEventListener("keydown", function (evento) {
            if (!backdrop.hidden && evento.key === "Escape") {
                cerrarModalGuardar();
            }
        });

        refsModalGuardar = {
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

    function serializarPersonaje() {
        var stats = {};
        CARACTERISTICAS_DEF.forEach(function (def) {
            stats[def.clave] = Number(referenciasStats[def.clave].input.value);
        });

        var skills = Array.prototype.slice.call(filasHabilidades.querySelectorAll(".fila-item")).map(function (fila) {
            return {
                name: (fila.querySelector(".js-fila-nombre").value || "").trim(),
                quantity: Number(fila.querySelector(".js-fila-cantidad").value)
            };
        });

        var inventory = Array.prototype.slice.call(filasInventario.querySelectorAll(".fila-item")).map(function (fila) {
            return {
                name: (fila.querySelector(".js-fila-nombre").value || "").trim(),
                quantity: Number(fila.querySelector(".js-fila-cantidad").value)
            };
        });

        return {
            id_character: idPersonajeEditar,
            user_id: sesionUsuario && sesionUsuario.id !== undefined
                ? sesionUsuario.id
                : (registroOriginal ? registroOriginal.user_id : 2),
            name: (inputNombre.value || "").trim(),
            race: (inputRaza.value || "").trim(),
            class: (inputClase.value || "").trim(),
            level: Number(inputNivel.value),
            image: archivoRetratoNombre,
            hp_max: Number(inputVidaMax.value),
            hp_current: Number(inputVidaActual.value),
            resistance: inputResistenciaMax.value === "" ? 0 : Number(inputResistenciaMax.value),
            stats: stats,
            skills: skills,
            inventory: inventory,
            modifiers: registroOriginal && Array.isArray(registroOriginal.modifiers) ? registroOriginal.modifiers : [],
            campaign: registroOriginal ? (registroOriginal.campaign || null) : null
        };
    }

    function guardarEnSesion(personajeGuardado, eraEdicion) {
        var guardarLista = function (listaBase) {
            var lista = Array.isArray(listaBase) ? listaBase.slice() : [];
            if (eraEdicion && personajeGuardado.id_character !== null) {
                var idx = lista.findIndex(function (item) {
                    return Number(item.id_character) === Number(personajeGuardado.id_character);
                });
                if (idx !== -1) {
                    lista[idx] = personajeGuardado;
                } else {
                    lista.push(personajeGuardado);
                }
            } else {
                var maxId = lista.reduce(function (acc, item) {
                    var n = Number(item.id_character) || 0;
                    return n > acc ? n : acc;
                }, 0);
                personajeGuardado.id_character = maxId + 1;
                lista.push(personajeGuardado);
            }
            sessionStorage.setItem(CLAVE_STORAGE_PERSONAJES, JSON.stringify(lista));
            return personajeGuardado;
        };

        var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
        if (guardadaRaw) {
            try {
                return Promise.resolve(guardarLista(JSON.parse(guardadaRaw)));
            } catch (e) {
                // Continuar al fetch del mock
            }
        }

        return fetch(URL_MOCK_PERSONAJES)
            .then(function (r) {
                return r.ok ? r.json() : [];
            })
            .then(function (listaMock) {
                return guardarLista(listaMock);
            })
            .catch(function () {
                return guardarLista([]);
            });
    }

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
        inputVidaActual.value = pj.hp_current !== undefined ? pj.hp_current : (pj.hp_max !== undefined ? pj.hp_max : 40);
        inputResistenciaMax.value = pj.resistance !== undefined ? pj.resistance : 20;

        if (pj.image) {
            var trozos = String(pj.image).split("/");
            archivoRetratoNombre = trozos[trozos.length - 1] || "default.png";
        }
        textoRetrato.textContent = "Archivo: " + archivoRetratoNombre;

        if (pj.stats) {
            CARACTERISTICAS_DEF.forEach(function (def) {
                var ref = referenciasStats[def.clave];
                if (pj.stats[def.clave] !== undefined) {
                    ref.input.value = pj.stats[def.clave];
                    ref.refrescar();
                }
            });
        }

        filasHabilidades.innerHTML = "";
        if (Array.isArray(pj.skills)) {
            pj.skills.forEach(function (sk) {
                agregarFilaNumerica(filasHabilidades, "Habilidad", "+0", sk);
            });
        }

        filasInventario.innerHTML = "";
        if (Array.isArray(pj.inventory)) {
            pj.inventory.forEach(function (it) {
                agregarFilaNumerica(filasInventario, "Objeto", "Cant.", it);
            });
        }

        pintarAviso("Cargado personaje \"" + (pj.name || ("#" + pj.id_character)) + "\" para edición.");
    }

    function comprobarParametroId() {
        var params = new URLSearchParams(window.location.search);
        var idStr = params.get("id");
        if (!idStr) {
            return;
        }
        var idNum = Number(idStr);

        var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
        if (guardadaRaw) {
            try {
                var listaGuardada = JSON.parse(guardadaRaw);
                if (Array.isArray(listaGuardada)) {
                    var pjGuardado = listaGuardada.find(function (item) {
                        return Number(item.id_character) === idNum;
                    });
                    if (pjGuardado) {
                        cargarDatosEdicion(pjGuardado);
                        return;
                    }
                }
            } catch (e) {
                // Continuar al mock
            }
        }

        fetch(URL_MOCK_PERSONAJES)
            .then(function (resp) {
                if (!resp.ok) {
                    throw new Error("Error al leer mock");
                }
                return resp.json();
            })
            .then(function (lista) {
                if (!Array.isArray(lista)) {
                    return;
                }
                var pj = lista.find(function (item) {
                    return Number(item.id_character) === idNum;
                });
                if (pj) {
                    cargarDatosEdicion(pj);
                } else {
                    pintarErrores(["No existe ningún personaje con id=" + idStr + "."]);
                }
            })
            .catch(function () {
                pintarErrores(["No se pudieron cargar los datos del personaje a editar."]);
            });
    }

    [
        { el: inputNombre, fn: function () { limpiarErrorInput(inputNombre); } },
        { el: inputRaza, fn: function () { limpiarErrorInput(inputRaza); } },
        { el: inputClase, fn: function () { limpiarErrorInput(inputClase); } },
        { el: inputNivel, fn: function () { limpiarErrorInput(inputNivel); } },
        { el: inputVidaMax, fn: function () { limpiarErrorInput(inputVidaMax); limpiarErrorInput(inputVidaActual); } },
        { el: inputResistenciaMax, fn: function () { limpiarErrorInput(inputResistenciaMax); } },
        { el: inputVidaActual, fn: function () { limpiarErrorInput(inputVidaActual); } }
    ].forEach(function (item) {
        if (item.el) {
            item.el.addEventListener("input", item.fn);
        }
    });

    inputRetrato.addEventListener("change", function () {
        var archivo = inputRetrato.files && inputRetrato.files[0];
        if (!archivo) {
            return;
        }
        limpiarErrorInput(inputRetrato);
        var error = comprobarImagen(archivo);
        if (error) {
            inputRetrato.value = "";
            marcarErrorInput(inputRetrato, error);
            pintarErrores([error]);
            return;
        }
        pintarErrores([]);
        archivoRetratoNombre = archivo.name;
        textoRetrato.textContent = archivo.name;
    });

    btnAddHabilidad.addEventListener("click", function () {
        agregarFilaNumerica(filasHabilidades, "Habilidad", "+0", { name: "", quantity: 1 });
    });

    btnAddObjeto.addEventListener("click", function () {
        agregarFilaNumerica(filasInventario, "Objeto", "Cant.", { name: "", quantity: 1 });
    });

    btnAnterior.addEventListener("click", function () {
        if (pasoActivo > 1) {
            irAPaso(pasoActivo - 1);
        }
    });

    btnSiguiente.addEventListener("click", function () {
        var erroresPaso = validarPasoPorNumero(pasoActivo, true);
        if (erroresPaso.length > 0) {
            pintarErrores(erroresPaso);
            return;
        }
        if (pasoActivo < 3) {
            irAPaso(pasoActivo + 1);
        }
    });

    pestanas.forEach(function (tab) {
        tab.addEventListener("click", function () {
            var destino = Number(tab.dataset.stepTab);
            if (destino <= pasoActivo) {
                irAPaso(destino);
                return;
            }
            var erroresPaso = validarPasoPorNumero(pasoActivo, true);
            if (erroresPaso.length > 0) {
                pintarErrores(erroresPaso);
                return;
            }
            irAPaso(destino);
        });
    });

form.addEventListener("submit", function (evento) {
        evento.preventDefault();
        limpiarTodosLosErroresCampos();

        var errores = validarFormularioCompleto(true);
        if (errores.length > 0) {
            pintarErrores(errores);

            if (validarPaso1(false).length > 0) {
                irAPaso(1);
                validarPaso1(true);
                pintarErrores(errores);
            } else if (validarPaso2(false).length > 0) {
                irAPaso(2);
                validarPaso2(true);
                pintarErrores(errores);
            }
            return;
        }

        pintarErrores([]);
        var eraEdicion = idPersonajeEditar !== null;
        var jsonFinal = serializarPersonaje();

        construirModalGuardar().abrir(jsonFinal, eraEdicion);
    });

    construirTarjetasCaracteristicas();
    irAPaso(1);

    if (window.sesionLista && typeof window.sesionLista.then === "function") {
        window.sesionLista.then(function (user) {
            sesionUsuario = user;
            comprobarParametroId();
        });
    } else {
        comprobarParametroId();
    }
})();