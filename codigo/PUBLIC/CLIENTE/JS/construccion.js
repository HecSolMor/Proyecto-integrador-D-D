
(function () {
    var params = new URLSearchParams(window.location.search);
    var seccion = (params.get("seccion") || "").trim().slice(0, 60);

    if (seccion) {
        document.getElementById("nombre-seccion").textContent = seccion;
        document.title = seccion + "En obras - D&D WEB";
    }
})();