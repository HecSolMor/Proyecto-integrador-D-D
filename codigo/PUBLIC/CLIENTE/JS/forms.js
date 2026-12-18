// ============================================================================
// forms.js - Validación con Constraint Validation API, errores, formToJSON y showJSON
// Frente C · Personajes + JS común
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
            if (!item) {
                continue;
            }
            var campoRef = item.campo ? form.elements[item.campo] : null;
            if (campoRef && campoRef.nodeType) {
                campoRef.classList.add("campo-invalido");
                campoRef.setAttribute("aria-invalid", "true");
            }
            var contenedorArr = obtenerContenedorError(form, campoRef, "error-campo");
            contenedorArr.textContent = item.mensaje || "Campo no válido.";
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

    // Mensaje puesto desde JS con setCustomValidity (p. ej. imagen de más de 2 MB)
    if (v.customError) {
        return campo.validationMessage;
    }
    if (v.valueMissing) {
        return etiqueta + " es obligatorio.";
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
    if (v.badInput) {
        return "Introduce un valor válido en " + etiqueta + ".";
    }

    return etiqueta + " no es válido.";
}

// Devuelve el mensaje de error de un campo o "" si es válido.
// Reglas del HTML (required, min, max, pattern, maxlength...) con input.validity
// y reglas cruzadas: data-igual-a="password" (repetir contraseña) y PV actuales <= PV máximos
function errorDeCampo(form, campo) {
    if (!campo.validity.valid) {
        return mensajePorValidity(campo);
    }

    var otro = campo.dataset.igualA ? form.elements[campo.dataset.igualA] : null;
    if (otro && campo.value !== otro.value) {
        return campo.dataset.igualMsg || "Los campos no coinciden.";
    }

    // Soporta nombres habituales como hp_current / hp_max o pv_actuales / pv_maximos
    if (campo.name === "hp_current" || campo.name === "pv_actuales") {
        var pvMaxCampo = form.elements["hp_max"] || form.elements["pv_maximos"];
        if (pvMaxCampo && campo.value !== "" && pvMaxCampo.value !== "" &&
            Number(campo.value) > Number(pvMaxCampo.value)) {
            return "Los PV actuales no pueden ser mayores que los PV máximos.";
        }
    } 

    return "";
}

// Solo se validan los campos con nombre de formularios con novalidate (no botones ni deshabilitados)
function esCampoValidable(campo) {
    return Boolean(campo && campo.form && campo.form.noValidate && campo.name && !campo.disabled &&
        campo.tagName !== "BUTTON" && campo.tagName !== "FIELDSET");
}

// Valida todos los campos y muestra los errores junto a cada uno
function validateForm(form) {
    if (!form) {
        return false;
    }

    clearErrors(form);

    var errores = {};
    var esValido = true;
    var elementos = form.elements;
    var i = 0;

    for (i = 0; i < elementos.length; i++) {
        var campo = elementos[i];

        if (!esCampoValidable(campo) || errores[campo.name]) {
            continue;
        }

        var mensaje = errorDeCampo(form, campo);
        if (mensaje) {
            errores[campo.name] = mensaje;
            esValido = false;
        }
    }

    if (!esValido) {
        showErrors(form, errores);
        // Lleva el foco al primer campo con error
        var primero = form.querySelector(".campo-invalido");
        if (primero) {
            primero.focus();
        }
        return false;
    }

    return true;
}

// Valida un solo campo y pone o quita su mensaje de error
function validarCampo(form, campo) {
    var mensaje = errorDeCampo(form, campo);
    var previo = form.querySelector('.error-campo[data-campo="' + campo.name + '"]');
    if (previo) {
        previo.remove();
    }

    campo.classList.toggle("campo-invalido", Boolean(mensaje));
    if (mensaje) {
        campo.setAttribute("aria-invalid", "true");
        obtenerContenedorError(form, campo, "error-campo").textContent = mensaje;
    } else {
        campo.removeAttribute("aria-invalid");
    }

    return !mensaje;
}

// Validación al perder el foco y, si el campo ya tenía error, mientras se corrige
// (el mensaje desaparece en cuanto el valor es correcto). Sirve para todos los
// formularios con novalidate de la página, también los campos añadidos por JS.
document.addEventListener("focusout", function (evento) {
    if (esCampoValidable(evento.target)) {
        validarCampo(evento.target.form, evento.target);
    }
});

document.addEventListener("input", function (evento) {
    var campo = evento.target;
    if (esCampoValidable(campo) && campo.classList.contains("campo-invalido")) {
        validarCampo(campo.form, campo);
    }
});

// Convierte los datos del formulario en un objeto, convirtiendo valores numéricos
function formToJSON(form) {
    if (!form) {
        return {};
    }

    var formData = new FormData(form);
    var resultado = {};

    formData.forEach(function (valor, clave) {
        var campo = form.elements[clave];
        // Los radio (p. ej. "role") devuelven una RadioNodeList, que no tiene dataset
        var esCampoNumerico = campo && (campo.type === "number" || (campo.dataset && campo.dataset.type === "number"));
        // Una contraseña como "12345678" debe seguir siendo texto (el servidor exige string)
        var esContrasena = campo && campo.type === "password";
        var valorConvertido = valor;

        if (valor instanceof File) {
            valorConvertido = valor.name;
        } else if (esCampoNumerico) {
            if (valor === "") {
                valorConvertido = null;
            } else {
                var numero = Number(valor);
                valorConvertido = Number.isNaN(numero) ? valor : numero;
            }
        } else if (!esContrasena && typeof valor === "string" && valor.trim() !== "" && !Number.isNaN(Number(valor))) {
            valorConvertido = Number(valor);
        }

        if (Object.prototype.hasOwnProperty.call(resultado, clave)) {
            if (!Array.isArray(resultado[clave])) {
                resultado[clave] = [resultado[clave]];
            }
            resultado[clave].push(valorConvertido);
        } else {
            resultado[clave] = valorConvertido;
        }
    });

    return resultado;
}

// Muestra el objeto convertido a JSON formateado mediante alert()
function showJSON(data) {
    if (typeof data === "string") {
        try {
            alert(JSON.stringify(JSON.parse(data), null, 2));
            return;
        } catch (e) {
            alert(data);
            return;
        }
    }
    alert(JSON.stringify(data, null, 2));
}