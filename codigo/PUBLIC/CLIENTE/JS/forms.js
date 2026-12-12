// ============================================================================
// forms.js - Validación con Constraint Validation API, errores, formToJSON y showJSON
// ============================================================================

// Limpia los mensajes de error anteriores dentro del formulario
function clearErrors(form) {
    if (!form) {
        return;
    }

    var mensajesPrevios = form.querySelectorAll(".error-campo, .error-formulario");
    var i = 0;
    for (i = 0; i < mensajesPrevios.length; i++) {
        mensajesPrevios[i].remove();
    }

    var elementos = form.elements;
    var j = 0;
    for (j = 0; j < elementos.length; j++) {
        elementos[j].classList.remove("campo-invalido");
        elementos[j].removeAttribute("aria-invalid");
    }
}

// Busca o crea un contenedor de error justo después del campo indicado
function obtenerContenedorError(form, campo, claseCss) {
    var selector = campo && campo.name
        ? "." + claseCss + '[data-campo="' + campo.name + '"]'
        : "." + claseCss;
    var existente = form.querySelector(selector);

    if (existente) {
        return existente;
    }

    var divError = document.createElement("div");
    divError.className = claseCss;
    if (campo && campo.name) {
        divError.setAttribute("data-campo", campo.name);
    }

    if (campo && campo.parentNode) {
        campo.parentNode.appendChild(divError);
    } else {
        form.appendChild(divError);
    }

    return divError;
}

// Muestra los errores en el formulario
// Acepta un objeto { nombreCampo: "mensaje", _general: "mensaje" } o un array de objetos { campo, mensaje }
function showErrors(form, errores) {
    if (!form || !errores) {
        return;
    }

    clearErrors(form);

    if (Array.isArray(errores)) {
        var idx = 0;
        for (idx = 0; idx < errores.length; idx++) {
            var item = errores[idx];
            var campoRef = item.campo ? form.elements[item.campo] : null;
            if (campoRef && campoRef.nodeType) {
                campoRef.classList.add("campo-invalido");
                campoRef.setAttribute("aria-invalid", "true");
            }
            var contenedorArr = obtenerContenedorError(form, campoRef, "error-campo");
            contenedorArr.textContent = item.mensaje;
        }
        return;
    }

    var claves = Object.keys(errores);
    var k = 0;
    for (k = 0; k < claves.length; k++) {
        var clave = claves[k];
        var textoError = errores[clave];
        if (!textoError) {
            continue;
        }

        if (clave === "_general") {
            var contGeneral = form.querySelector(".error-formulario");
            if (!contGeneral) {
                contGeneral = document.createElement("div");
                contGeneral.className = "error-formulario";
                form.insertBefore(contGeneral, form.firstChild);
            }
            contGeneral.textContent = textoError;
        } else {
            var campo = form.elements[clave];
            if (campo && campo.nodeType) {
                campo.classList.add("campo-invalido");
                campo.setAttribute("aria-invalid", "true");
            }
            var contCampo = obtenerContenedorError(form, campo, "error-campo");
            contCampo.textContent = textoError;
        }
    }
}

// Traduce el estado de ValidityState de un campo a un mensaje en español
function mensajePorValidity(campo) {
    var v = campo.validity;
    var etiqueta = campo.dataset.label || campo.name || "Este campo";

    if (v.valueMissing) {
        return etiqueta + " es obligatorio.";
    }
    if (v.tooShort) {
        return etiqueta + " debe tener al menos " + campo.minLength + " caracteres.";
    }
    if (v.tooLong) {
        return etiqueta + " no puede superar los " + campo.maxLength + " caracteres.";
    }
    if (v.rangeUnderflow) {
        return etiqueta + " no puede ser menor que " + campo.min + ".";
    }
    if (v.rangeOverflow) {
        return etiqueta + " no puede ser mayor que " + campo.max + ".";
    }
    if (v.stepMismatch) {
        return etiqueta + " no cumple el incremento permitido (" + campo.step + ").";
    }
    if (v.patternMismatch) {
        return campo.dataset.patternMsg || (etiqueta + " no tiene un formato válido.");
    }
    if (v.typeMismatch) {
        if (campo.type === "email") {
            return "Introduce un correo electrónico válido.";
        }
        if (campo.type === "url") {
            return "Introduce una URL válida.";
        }
        return etiqueta + " tiene un tipo de dato no válido.";
    }
    if (v.badInput) {
        return "Introduce un valor válido en " + etiqueta + ".";
    }

    return etiqueta + " no es válido.";
}

// Valida reglas HTML (required, min, max, pattern, maxlength...) con input.validity
// y añade reglas cruzadas (por ejemplo, PV actuales <= PV máximos)
function validateForm(form) {
    clearErrors(form);

    var errores = {};
    var esValido = true;
    var elementos = form.elements;
    var i = 0;

    for (i = 0; i < elementos.length; i++) {
        var campo = elementos[i];
        var tag = campo.tagName;

        // Ignoramos botones y elementos sin nombre
        if (!campo.name || tag === "BUTTON" || tag === "FIELDSET") {
            continue;
        }

        if (!campo.validity.valid) {
            errores[campo.name] = mensajePorValidity(campo);
            esValido = false;
        }
    }

    // Reglas cruzadas específicas (ej. PV actuales <= PV máximos)
    // Soporta nombres habituales como hp_current / hp_max o pv_actuales / pv_maximos
    var pvActualCampo = form.elements["hp_current"] || form.elements["pv_actuales"];
    var pvMaxCampo = form.elements["hp_max"] || form.elements["pv_maximos"];

    if (pvActualCampo && pvMaxCampo && pvActualCampo.value !== "" && pvMaxCampo.value !== "") {
        var pvActual = Number(pvActualCampo.value);
        var pvMax = Number(pvMaxCampo.value);

        if (!Number.isNaN(pvActual) && !Number.isNaN(pvMax) && pvActual > pvMax) {
            var claveDestino = pvActualCampo.name;
            errores[claveDestino] = "Los PV actuales no pueden ser mayores que los PV máximos.";
            esValido = false;
        }
    }

    if (!esValido) {
        showErrors(form, errores);
        return false;
    }

    return true;
}

// Convierte los datos del formulario en un objeto, convirtiendo valores numéricos
function formToJSON(form) {
    var formData = new FormData(form);
    var resultado = {};

    formData.forEach(function (valor, clave) {
        var campo = form.elements[clave];
        var esCampoNumerico = campo && (campo.type === "number" || campo.dataset.type === "number");

        if (esCampoNumerico) {
            if (valor === "") {
                resultado[clave] = null;
            } else {
                var numero = Number(valor);
                resultado[clave] = Number.isNaN(numero) ? valor : numero;
            }
        } else {
            resultado[clave] = valor;
        }
    });

    return resultado;
}

// Muestra el objeto convertido a JSON formateado mediante alert()
function showJSON(data) {
    alert(JSON.stringify(data, null, 2));
}