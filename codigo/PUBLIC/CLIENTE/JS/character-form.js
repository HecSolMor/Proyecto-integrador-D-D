// ============================================================================
// character-form.js - Asistente en 3 pasos (08.1 -> 08.2 -> 08.3) en un HTML
// - Valida por paso al avanzar y valida todo al guardar con forms.js -> modal
// - Marca en rojo los inputs con error y muestra mensaje desde forms.js
// - En el paso 3 oculta el botón "Siguiente" y muestra "Guardar personaje"
// - Persiste en sessionStorage y redirige a personajes.html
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

    var rejillaStats = document.getElementById("rejilla-caracteristicas");
    var filasHabilidades = document.getElementById("filas-habilidades");
    var filasInventario = document.getElementById("filas-inventario");

    var btnAddHabilidad = document.getElementById("btn-anadir-habilidad");
    var btnAddObjeto = document.getElementById("btn-anadir-objeto");

    var pasoActivo = 1;
    var idPersonajeEditar = null;
    var registroOriginal = null;
    var RETRATO_DEFECTO = "../IMG/personaje.png";
    var archivoRetratoNombre = RETRATO_DEFECTO;
    var retratoDataUrl = null;
    var sesionUsuario = null;
    var referenciasStats = {};

    var personajePendienteGuardar = null;
    var refsModalGuardar = null;

    if (inputVidaMax && !inputVidaMax.name) {
        inputVidaMax.name = "hp_max";
    }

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
            return "<li>" + escaparHtml(msg) + "</li>";
        }).join("");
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
        input.classList.remove("is-error-campo", "campo-invalido");
        input.removeAttribute("aria-invalid");
        var contenedor = input.closest(".campo, .stat-carta, .bloque-lista") || input.parentElement;
        if (!contenedor) {
            return;
        }
        var msgExistente = contenedor.querySelector('[data-error-para="' + input.id + '"]');
        if (msgExistente) {
            msgExistente.remove();
        }
        if (input.name && form) {
            var msgForms = form.querySelector('.error-campo[data-campo="' + input.name + '"]');
            if (msgForms) {
                msgForms.remove();
            }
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
            limpiarErrorInput(inp);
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

    function obtenerMensajeCampo(campo, mensajeDefecto, sufijoSiHayLabel) {
        var etiqueta = campo && campo.dataset && campo.dataset.label ? campo.dataset.label.trim() : "";
        if (!etiqueta) {
            return mensajeDefecto;
        }
        return sufijoSiHayLabel ? (etiqueta + " " + sufijoSiHayLabel).trim() : etiqueta;
    }

    function registrarFalloCampo(fallos, mostrarEnCampos, input, mensaje) {
        fallos.push(mensaje);
        if (mostrarEnCampos) {
            marcarErrorInput(input, mensaje);
        }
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
            inputNum.name = "stat_" + item.clave;
            inputNum.dataset.label = item.etiqueta;
            inputNum.className = "stat-carta__num";
            inputNum.required = true;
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
        var indice = contenedor.querySelectorAll(".fila-item").length + 1;
        var prefijo = (contenedor === filasHabilidades) ? "habilidad" : "objeto";

        var fila = document.createElement("div");
        fila.className = "fila-item";

        var inpNom = document.createElement("input");
        inpNom.type = "text";
        inpNom.name = prefijo + "_nombre_" + indice;
        inpNom.dataset.label = (prefijo === "habilidad") ? "Habilidad " + indice : "Objeto " + indice;
        inpNom.className = "js-fila-nombre";
        inpNom.required = true;
        inpNom.placeholder = placeholderNombre;
        inpNom.value = (datos && datos.name) ? datos.name : "";

        var inpCant = document.createElement("input");
        inpCant.type = "number";
        inpCant.name = prefijo + "_cantidad_" + indice;
        inpCant.dataset.label = "Cantidad (" + prefijo + " " + indice + ")";
        inpCant.className = "js-fila-cantidad";
        inpCant.required = true;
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

        function limpiarFilaAlEditar() {
            limpiarErroresFila(fila);
        }

        inpNom.addEventListener("input", limpiarFilaAlEditar);
        inpCant.addEventListener("input", limpiarFilaAlEditar);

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

    function validarPaso2(mostrarEnCampos) {
        var fallos = [];
        CARACTERISTICAS_DEF.forEach(function (def) {
            var ref = referenciasStats[def.clave];
            var val = ref.input.value;
            if (mostrarEnCampos) {
                limpiarErrorInput(ref.input);
            }
            if (!esEnteroValido(val) || Number(val) < 1 || Number(val) > 20) {
                fallos.push(def.etiqueta + " es obligatoria y debe ser un entero entre 1 y 20.");
                if (mostrarEnCampos) {
                    marcarErrorInput(ref.input, "Entero 1–20");
                }
            }
        });
        return fallos;
    }

    function validarFilasLista(contenedor, etiquetaItem, etiquetaLista, mostrarEnCampos) {
        var fallos = [];
        Array.prototype.slice.call(contenedor.querySelectorAll(".fila-item")).forEach(function (fila, i) {
            var inpNom = fila.querySelector(".js-fila-nombre");
            var inpCant = fila.querySelector(".js-fila-cantidad");
            var nom = (inpNom.value || "").trim();
            var cant = inpCant.value;
            var sinNombre = !nom;
            var sinCantidad = !esEnteroValido(cant) || Number(cant) < 1;
            var malos = [];

            if (mostrarEnCampos) {
                limpiarErroresFila(fila);
            }
            if (sinNombre) {
                malos.push(inpNom);
                fallos.push(etiquetaItem + " " + (i + 1) + ": el nombre es obligatorio.");
            }
            if (sinCantidad) {
                malos.push(inpCant);
                fallos.push(etiquetaLista + " " + (i + 1) + ": la cantidad es obligatoria y debe ser un entero ≥ 1.");
            }
            if (mostrarEnCampos && malos.length > 0) {
                var txtFila = sinNombre && sinCantidad
                    ? "Nombre obligatorio y cantidad entera ≥ 1."
                    : (sinNombre ? "El nombre es obligatorio." : "La cantidad debe ser un entero ≥ 1.");
                marcarErrorFila(fila, malos, txtFila);
            }
        });
        return fallos;
    }

    function validarPaso3(mostrarEnCampos) {
        return validarFilasLista(filasHabilidades, "Habilidad", "Habilidad", mostrarEnCampos)
            .concat(validarFilasLista(filasInventario, "Objeto de inventario", "Objeto de inventario", mostrarEnCampos));
    }

    function validarPasoPorNumero(num, mostrarEnCampos) {
        if (num === 1) { return validarPaso1(Boolean(mostrarEnCampos)); }
        if (num === 2) { return validarPaso2(Boolean(mostrarEnCampos)); }
        if (num === 3) { return validarPaso3(Boolean(mostrarEnCampos)); }
        return [];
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
        guardarEnSesion(datos, eraEdicion)
            .then(function () {
                window.location.href = PAGINA_LISTADO;
            })
            .catch(function (err) {
                console.error("Error al guardar personaje:", err);
                pintarErrores(["No se pudo guardar el personaje en la sesión."]);
            });

            showJSON(datos);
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

    function leerFilasSerializadas(contenedor) {
        return Array.prototype.slice.call(contenedor.querySelectorAll(".fila-item")).map(function (fila) {
            return {
                name: (fila.querySelector(".js-fila-nombre").value || "").trim(),
                quantity: Number(fila.querySelector(".js-fila-cantidad").value)
            };
        });
    }

    function leerImagenComoDataUrl(archivo, maxLado, callback) {
        var reader = new FileReader();
        reader.onload = function () {
            var img = new Image();
            img.onload = function () {
                var ancho = img.width;
                var alto = img.height;
                if (ancho > maxLado || alto > maxLado) {
                    if (ancho >= alto) {
                        alto = Math.round((alto * maxLado) / ancho);
                        ancho = maxLado;
                    } else {
                        ancho = Math.round((ancho * maxLado) / alto);
                        alto = maxLado;
                    }
                }
                var canvas = document.createElement("canvas");
                canvas.width = ancho;
                canvas.height = alto;
                var ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, ancho, alto);
                callback(canvas.toDataURL("image/webp", 0.85));
            };
            img.onerror = function () {
                callback(reader.result);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(archivo);
    }

    function serializarPersonaje() {
        var stats = {};
        CARACTERISTICAS_DEF.forEach(function (def) {
            stats[def.clave] = Number(referenciasStats[def.clave].input.value);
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
            image: retratoDataUrl
                || (registroOriginal && registroOriginal.image)
                || RETRATO_DEFECTO,
            hp_max: Number(inputVidaMax.value),
            resistance: inputResistenciaMax.value === "" ? 0 : Number(inputResistenciaMax.value),
            stats: stats,
            skills: leerFilasSerializadas(filasHabilidades),
            inventory: leerFilasSerializadas(filasInventario),
            modifiers: registroOriginal && Array.isArray(registroOriginal.modifiers) ? registroOriginal.modifiers : [],
            campaign: registroOriginal ? (registroOriginal.campaign || null) : null
        };
    }

    function obtenerListaPersonajesBase() {
        var guardadaRaw = sessionStorage.getItem(CLAVE_STORAGE_PERSONAJES);
        if (guardadaRaw) {
            try {
                var parseada = JSON.parse(guardadaRaw);
                if (Array.isArray(parseada)) {
                    return Promise.resolve(parseada);
                }
            } catch (e) {
                // Continuar al fetch del mock
            }
        }

        return fetch(URL_MOCK_PERSONAJES)
            .then(function (resp) {
                return resp.ok ? resp.json() : [];
            })
            .then(function (listaMock) {
                return Array.isArray(listaMock) ? listaMock : [];
            })
            .catch(function () {
                return [];
            });
    }

    function guardarEnSesion(personajeGuardado, eraEdicion) {
        return obtenerListaPersonajesBase().then(function (listaBase) {
            var lista = listaBase.slice();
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
        });
    }

    function poblarListaFilas(contenedor, items, placeholderNombre, placeholderNum) {
        contenedor.innerHTML = "";
        if (Array.isArray(items)) {
            items.forEach(function (dato) {
                agregarFilaNumerica(contenedor, placeholderNombre, placeholderNum, dato);
            });
        }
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
        inputResistenciaMax.value = pj.resistance !== undefined ? pj.resistance : 20;

        retratoDataUrl = null;
        if (pj.image) {
            var imgStr = String(pj.image);
            if (imgStr.indexOf("data:image/") === 0) {
                retratoDataUrl = imgStr;
                archivoRetratoNombre = "retrato-guardado.webp";
            } else {
                var trozos = imgStr.split("/");
                archivoRetratoNombre = trozos[trozos.length - 1] || RETRATO_DEFECTO;
            }
        } else {
            archivoRetratoNombre = RETRATO_DEFECTO;
        }
        textoRetrato.textContent = "Archivo: " + archivoRetratoNombre;

        if (pj.stats) {
            CARACTERISTICAS_DEF.forEach(function (def) {
                var ref = referenciasStats[def.clave];
                if (ref && pj.stats[def.clave] !== undefined) {
                    ref.input.value = pj.stats[def.clave];
                    ref.refrescar();
                }
            });
        }

        poblarListaFilas(filasHabilidades, pj.skills, "Habilidad", "+0");
        poblarListaFilas(filasInventario, pj.inventory, "Objeto", "Cant.");

        pintarAviso("Cargado personaje \"" + (pj.name || ("#" + pj.id_character)) + "\" para edición.");
    }

    function comprobarParametroId() {
        var params = new URLSearchParams(window.location.search);
        var idStr = params.get("id");
        if (!idStr) {
            return;
        }
        var idNum = Number(idStr);

        obtenerListaPersonajesBase().then(function (lista) {
            var pj = lista.find(function (item) {
                return Number(item.id_character) === idNum;
            });
            if (pj) {
                cargarDatosEdicion(pj);
            } else {
                pintarErrores(["No existe ningún personaje con id=" + idStr + "."]);
            }
        });
    }

    [inputNombre, inputRaza, inputClase, inputNivel, inputVidaMax, inputResistenciaMax].forEach(function (campo) {
        if (campo) {
            campo.addEventListener("input", function () {
                limpiarErrorInput(campo);
            });
        }
    });

    if (inputRetrato) {
        inputRetrato.addEventListener("change", function () {
            var archivo = inputRetrato.files && inputRetrato.files[0];
            limpiarErrorInput(inputRetrato);
            pintarErrores([]);

            if (!archivo) {
                archivoRetratoNombre = RETRATO_DEFECTO;
                retratoDataUrl = null;
                if (textoRetrato) { textoRetrato.textContent = "JPG, PNG o WEBP · máx. 2 MB"; }
                return;
            }

            archivoRetratoNombre = archivo.name;
            if (textoRetrato) { textoRetrato.textContent = archivo.name; }

            var err = comprobarImagen(archivo);
            if (err) {
                retratoDataUrl = null;
                pintarErrores([err]);
                marcarErrorInput(inputRetrato, err);
                return;
            }

            leerImagenComoDataUrl(archivo, 320, function (dataUrl) {
                retratoDataUrl = dataUrl;
            });
        });
    }

    if (btnAddHabilidad) {
        btnAddHabilidad.addEventListener("click", function () {
            agregarFilaNumerica(filasHabilidades, "Nombre de habilidad", "Cant.", null);
        });
    }

    if (btnAddObjeto) {
        btnAddObjeto.addEventListener("click", function () {
            agregarFilaNumerica(filasInventario, "Nombre de objeto", "Cant.", null);
        });
    }

    if (btnAnterior) {
        btnAnterior.addEventListener("click", function () {
            if (pasoActivo > 1) {
                irAPaso(pasoActivo - 1);
            }
        });
    }

    function validarCamposPasoConForms(numPaso) {
        var panel = form ? form.querySelector('[data-step-panel="' + numPaso + '"]') : null;
        if (!panel) {
            return true;
        }

        if (typeof clearErrors === "function" && form) {
            clearErrors(form);
        }

        var todoOk = true;
        var primerInvalido = null;
        var campos = Array.prototype.slice.call(panel.querySelectorAll("input, select, textarea"));

        campos.forEach(function (campo) {
            if (!campo.name || campo.disabled || campo.type === "file") {
                return;
            }
            var ok = typeof validarCampo === "function"
                ? validarCampo(form, campo)
                : campo.checkValidity();

            if (!ok) {
                todoOk = false;
                if (!primerInvalido) {
                    primerInvalido = campo;
                }
            }
        });

        if (numPaso === 1 && inputRetrato && inputRetrato.files && inputRetrato.files[0]) {
            var errImg = comprobarImagen(inputRetrato.files[0]);
            if (errImg) {
                todoOk = false;
                pintarErrores([errImg]);
                if (!primerInvalido) {
                    primerInvalido = inputRetrato;
                }
            } else {
                pintarErrores([]);
            }
        }

        if (!todoOk && primerInvalido && typeof primerInvalido.focus === "function") {
            primerInvalido.focus();
        }

        return todoOk;
    }

    if (btnSiguiente) {
        btnSiguiente.addEventListener("click", function () {
            if (!validarCamposPasoConForms(pasoActivo)) {
                return;
            }
            irAPaso(pasoActivo + 1);
        });
    }

    pestanas.forEach(function (tab) {
        tab.addEventListener("click", function () {
            var destino = Number(tab.dataset.stepTab);
            if (destino <= pasoActivo) {
                irAPaso(destino);
                return;
            }
            for (var p = pasoActivo; p < destino; p++) {
                var fallos = validarPasoPorNumero(p, true);
                if (fallos.length > 0) {
                    irAPaso(p);
                    pintarErrores(fallos);
                    return;
                }
            }
            irAPaso(destino);
        });
    });

    if (form) {
        form.addEventListener("submit", function (evento) {
            evento.preventDefault();

            var errorImagen = null;
            if (inputRetrato && inputRetrato.files && inputRetrato.files[0]) {
                errorImagen = comprobarImagen(inputRetrato.files[0]);
            }

            var todoValido = typeof validateForm === "function" ? validateForm(form) : form.checkValidity();

            if (!todoValido || errorImagen) {
                if (!todoValido) {
                    var primerInvalido = form.querySelector(".campo-invalido");
                    var panelInvalido = primerInvalido ? primerInvalido.closest("[data-step-panel]") : null;
                    if (panelInvalido) {
                        irAPaso(Number(panelInvalido.dataset.stepPanel));
                        if (primerInvalido && typeof primerInvalido.focus === "function") {
                            primerInvalido.focus();
                        }
                    }
                }
                pintarErrores(errorImagen ? [errorImagen] : []);
                return;
            }

            pintarErrores([]);
            var datosPersonaje = serializarPersonaje();
            var modal = construirModalGuardar();
            modal.abrir(datosPersonaje, Boolean(idPersonajeEditar !== null));
        });
    }

    construirTarjetasCaracteristicas();
    comprobarParametroId();
    pintarAviso("");
    irAPaso(1);
})();