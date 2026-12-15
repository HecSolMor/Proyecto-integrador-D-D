// ============================================================================
// recuperar.js - Recuperar contraseña (Sprint 1: solo pantalla)
// Valida el email con forms.js y muestra el JSON que se enviará al servidor
// ============================================================================

var formRecuperar = document.getElementById("form-recuperar");

formRecuperar.addEventListener("submit", function (evento) {
    evento.preventDefault();

    if (!validateForm(formRecuperar)) {
        return;
    }

    showJSON(formToJSON(formRecuperar));
});
