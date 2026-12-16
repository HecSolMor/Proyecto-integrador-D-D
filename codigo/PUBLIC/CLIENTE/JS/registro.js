// registro.js - Crear cuenta: valida con forms.js, envía a register.php con
// api.js y, si el servidor responde 201, entra al panel con la sesión iniciada

var formRegistro = document.getElementById("form-registro");
var botonCrear = formRegistro.querySelector("button[type=submit]");

formRegistro.addEventListener("submit", function (evento) {
    evento.preventDefault();

    if (!validateForm(formRegistro)) {
        return;
    }

    var datos = formToJSON(formRegistro);
    // "Repetir contraseña" solo sirve para comprobar que coinciden: no se envía
    delete datos.password2;
    botonCrear.disabled = true;

    registrarUsuario(datos)
        .then(function () {
            window.location.href = "panel.html";
        })
        .catch(function (error) {
            // 422 llega como { error, errors: { campo: mensaje } }; sin respuesta no hay error.error
            var errores = error && error.errors
                ? error.errors
                : { _general: error && error.error ? error.error : "No se pudo conectar con el servidor. Inténtalo de nuevo." };
            showErrors(formRegistro, errores);
            botonCrear.disabled = false;
        });
});
