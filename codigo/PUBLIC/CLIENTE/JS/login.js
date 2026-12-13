// ============================================================================
// login.js - Valida el formulario con forms.js, llama a login.php con api.js
// y, si el servidor responde 200, entra al panel
// ============================================================================

var formLogin = document.getElementById("form-login");
var botonEntrar = formLogin.querySelector("button[type=submit]");

formLogin.addEventListener("submit", function (evento) {
    evento.preventDefault();

    if (!validateForm(formLogin)) {
        return;
    }

    var datos = formToJSON(formLogin);
    // Evita enviar dos veces mientras esperamos la respuesta
    botonEntrar.disabled = true;

    loginUsuario(datos.email, datos.password)
        .then(function () {
            window.location.href = "panel.html";
        })
        .catch(function (error) {
            // 401 y 422 llegan como { error: "..." }; sin respuesta del servidor no hay error.error
            var mensaje = error && error.error
                ? error.error
                : "No se pudo conectar con el servidor. Inténtalo de nuevo.";
            showErrors(formLogin, { _general: mensaje });
            botonEntrar.disabled = false;
        });
});
